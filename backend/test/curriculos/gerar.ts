/**
 * Refaz os PDFs e os JSON a partir de `fontes.ts`:
 *   npx ts-node test/curriculos/gerar.ts
 * Precisa do Chrome (`CHROME` diz o caminho). Só rode depois de mudar
 * `fontes.ts` ou o leitor de PDF.
 */
import { execFileSync } from 'child_process';
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'fs';
import { tmpdir } from 'os';
import * as path from 'path';
import { plain } from '../../src/resume/facts/plain-text';
import { PdfReaderService } from '../../src/resume/pdf-reader.service';
import { buildResumeText, sourceContact } from '../../src/resume/resume-text';
import {
  AiStructure,
  buildResume,
} from '../../src/resume/structure/resume-structure';
import { analysisAnswer } from '../gemini-falso';
import { Curriculo, CURRICULOS, Frase } from './fontes';

const CHROME = process.env.CHROME ?? 'google-chrome';
const frase = (item: string | Frase): Frase =>
  typeof item === 'string' ? { texto: item } : item;
const blocosDe = ({ blocos, itens }: Curriculo['secoes'][number]) =>
  blocos ?? [{ itens }];

const ESTILOS: Record<Curriculo['estilo'], string> = {
  simples: `body{font:11pt Arial} h1{font-size:20pt;margin:0} h2{font-size:13pt;color:#245;margin:14pt 0 4pt}
    .periodo{color:#555}`,
  centro: `body{font:11pt 'Liberation Serif'} header{text-align:center} h1{font-size:19pt;margin:0}
    h2{font-size:12pt;border-bottom:1px solid;margin:14pt 0 4pt} .bloco>div:first-child{display:flex;justify-content:space-between}`,
  tabela: `body{font:12pt 'Liberation Sans'} table{border-collapse:collapse;margin-bottom:16pt} td{vertical-align:top;line-height:1.7} .data{width:110pt} h1{font-size:17pt;margin:0} h2{font-size:13pt;margin:18pt 0 6pt}
    .bloco{margin-bottom:14pt} li{margin-bottom:5pt}`,
  word: `body{font:11pt Carlito} h1{font-size:16pt;margin:0} h2{font-size:12pt;text-transform:none;margin:12pt 0 2pt}
    ul{list-style:none;padding-left:12pt} li::before{content:"- "}`,
  formal: `body{font:11pt 'DejaVu Sans'} h1{font-size:15pt;margin:0;border-bottom:2px solid} h2{font-size:11pt;background:#ddd;padding:2pt 4pt}`,
};

const escape = (texto: string) =>
  texto.replace(/&/g, '&amp;').replace(/</g, '&lt;');

function html({ estilo, nome, titulo, contato, secoes }: Curriculo): string {
  const contatos = contato
    .map((parte) =>
      typeof parte === 'string'
        ? escape(parte)
        : `<a href="${parte.url}">${parte.texto}</a>`,
    )
    .join(' | ');
  const itens = (lista: (string | Frase)[] = [], corrido: boolean) =>
    corrido
      ? lista.map((item) => `<p>${escape(frase(item).texto)}</p>`).join('')
      : `<ul>${lista.map((item) => `<li>${escape(frase(item).texto)}</li>`).join('')}</ul>`;
  const corpo = secoes
    .map((secao) => {
      const blocos = blocosDe(secao)
        .map(({ org, cargo, periodo, itens: lista }) => {
          // Um cabeçalho em linhas separadas, outro em uma linha só.
          const cabeca = !org
            ? ''
            : estilo === 'centro'
              ? `<div><b>${escape(org)}</b><span>${periodo ?? ''}</span></div>${cargo ? `<div><i>${escape(cargo)}</i></div>` : ''}`
              : estilo === 'formal' || estilo === 'word'
                ? `<div><b>${[org, cargo, periodo].filter(Boolean).map(escape).join(' | ')}</b></div>`
                : `<div><b>${escape(cargo ?? org)}</b></div><div>${cargo ? escape(org) : ''} <span class="periodo">${cargo ? '| ' : ''}${periodo ?? ''}</span></div>`;
          const corpoDoBloco = lista ? itens(lista, !org) : '';
          return estilo === 'tabela' && org
            ? `<table><tr><td class="data">${periodo}</td><td><b>${escape(org)}</b><br><i>${escape(cargo)}</i>${corpoDoBloco}</td></tr></table>`
            : `<div class="bloco">${cabeca}${corpoDoBloco}</div>`;
        })
        .join('');
      return `<h2>${escape(secao.titulo)}</h2>${blocos}`;
    })
    .join('');
  return `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><style>
    @page{size:A4;margin:18mm} body{margin:0;line-height:1.4} ul{margin:3pt 0 6pt;padding-left:16pt}
    p{margin:2pt 0} .bloco{margin-bottom:6pt} ${ESTILOS[estilo]}</style>
    <header><h1>${escape(nome)}</h1>${titulo ? `<div>${escape(titulo)}</div>` : ''}<div>${contatos}</div></header>${corpo}</html>`;
}

function imprimir(curriculo: Curriculo, destino: string): void {
  const pasta = mkdtempSync(path.join(tmpdir(), 'curriculo-'));
  const pagina = path.join(pasta, 'c.html');
  writeFileSync(pagina, html(curriculo));
  execFileSync(
    CHROME,
    [
      '--headless',
      '--disable-gpu',
      `--user-data-dir=${pasta}/perfil`,
      '--no-pdf-header-footer',
      `--print-to-pdf=${destino}`,
      `file://${pagina}`,
    ],
    { stdio: 'ignore' },
  );
  rmSync(pasta, { recursive: true, force: true });
}

const letras = (texto: string) => plain(texto).replace(/[^a-z0-9]/g, '');

/** Acha no PDF lido as linhas de cada parte: é o que a IA faria. */
class Localizador {
  private proxima = 0;
  constructor(private readonly linhas: string[]) {}

  /** Linhas seguidas que formam exatamente o texto. */
  texto(texto: string): [number, number] {
    const alvo = letras(texto);
    for (let inicio = this.proxima; inicio < this.linhas.length; inicio++) {
      let junto = '';
      for (let fim = inicio; fim < this.linhas.length; fim++) {
        junto += letras(this.linhas[fim]);
        if (junto === alvo && letras(this.linhas[inicio])) {
          this.proxima = fim + 1;
          return [inicio + 1, fim + 1];
        }
        if (!alvo.startsWith(junto)) break;
      }
    }
    throw new Error(`Não achei no PDF: ${texto}`);
  }

  /** Linhas que, juntas, trazem todas as partes do cabeçalho. */
  cabecalho(partes: string[]): number[] {
    const alvos = partes.filter(Boolean).map(letras);
    const tem = (linha: number) =>
      alvos.some((alvo) => letras(this.linhas[linha] ?? '').includes(alvo));
    let inicio = this.proxima;
    while (inicio < this.linhas.length && !tem(inicio)) inicio++;
    let fim = inicio;
    const junto = () => letras(this.linhas.slice(inicio, fim + 1).join(' '));
    while (!alvos.every((alvo) => junto().includes(alvo))) {
      if (++fim >= this.linhas.length) {
        throw new Error(`Cabeçalho incompleto no PDF: ${partes.join(', ')}`);
      }
    }
    this.proxima = fim + 1;
    return Array.from({ length: fim - inicio + 1 }, (_, i) => inicio + i + 1);
  }
}

async function gerar(curriculo: Curriculo): Promise<void> {
  const base = path.join(__dirname, curriculo.arquivo);
  if (!curriculo.pdfPronto) imprimir(curriculo, `${base}.pdf`);
  if (!existsSync(`${base}.pdf`)) throw new Error(`Falta ${base}.pdf`);

  const lido = buildResumeText(
    await new PdfReaderService().read(readFileSync(`${base}.pdf`)),
  );
  const onde = new Localizador(lido.hidden);
  const tituloEm = curriculo.titulo
    ? lido.hidden.findIndex(
        (linha) => letras(linha) === letras(curriculo.titulo),
      ) + 1
    : null;

  const fracas: number[] = [];
  const perguntas: { line: number; kind: string; text: string }[] = [];
  const structure = {
    nameLine: 1,
    titleLine: tituloEm || null,
    sections: curriculo.secoes.map((secao) => ({
      type: secao.tipo,
      titleLine: onde.texto(secao.titulo)[0],
      entries: blocosDe(secao).map(({ org, cargo, periodo, itens }) => ({
        head: org ? onde.cabecalho([org, cargo, periodo]) : [],
        org: org ?? null,
        role: cargo ?? null,
        period: periodo ?? null,
        items: (itens ?? []).map(frase).map((item) => {
          const linhas = onde.texto(item.texto);
          const mudavel = ['PROFILE', 'EXPERIENCE', 'PROJECTS'];
          if (
            item.nova ||
            (curriculo.tudoFraco && mudavel.includes(secao.tipo))
          )
            fracas.push(linhas[0]);
          if (item.pergunta) {
            const [kind, text] = item.pergunta;
            perguntas.push({ line: linhas[0], kind, text });
          }
          return linhas;
        }),
      })),
    })),
    weakLines: fracas,
  };
  const analise = {
    analysis: {
      ...analysisAnswer(),
      ...(curriculo.vaga && {
        jobMatch: {
          adherencePercentage: 60,
          mainGaps: ['Parte do que o anúncio pede não aparece no currículo.'],
          missingKeywords: curriculo.faltam ?? [],
          suggestions: ['Conte onde você usou o que a vaga pede.'],
        },
      }),
    },
    structure,
    questions: perguntas,
  };

  const { items } = buildResume(structure as AiStructure, perguntas, {
    lines: lido.hidden,
    contact: sourceContact(lido),
    jobDescription: curriculo.vaga,
  });
  const frases = curriculo.secoes.flatMap((secao) =>
    blocosDe(secao).flatMap(({ itens }) => (itens ?? []).map(frase)),
  );
  const reescrita = {
    items: items.map(({ originalText }, index) => {
      const { nova, forte } =
        frases.find(({ texto }) => letras(texto) === letras(originalText)) ??
        {};
      return {
        id: `t${index + 1}`,
        text: nova ?? originalText,
        strong: forte ?? [],
      };
    }),
  };

  writeFileSync(
    `${base}.json`,
    `${JSON.stringify({ analise, reescrita }, null, 2)}\n`,
  );
  console.log(
    `${curriculo.arquivo}: ${lido.hidden.length} linhas, ${items.length} trechos, ${perguntas.length} perguntas`,
  );
}

(async () => {
  for (const curriculo of CURRICULOS) await gerar(curriculo);
})();
