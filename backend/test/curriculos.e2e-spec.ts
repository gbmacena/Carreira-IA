import { readFileSync } from 'fs';
import * as path from 'path';
import { MAX_ITEMS } from '../src/analysis/rewrite/rewrite-plan';
import { MAX_QUESTIONS } from '../src/resume/structure/questions';
import { PdfReaderService } from '../src/resume/pdf-reader.service';
import { Bloco, CURRICULOS, Frase } from './curriculos/fontes';
import { isRewrite, rawAnswer } from './gemini-falso';
import {
  Account,
  createAccount,
  sendResume,
  startApp,
  TestApp,
  until,
} from './helpers';

const file = (name: string) =>
  readFileSync(path.join(__dirname, 'curriculos', name));
const phrase = (item: string | Frase): Frase =>
  typeof item === 'string' ? { texto: item } : item;
/** Só letras e números: o PDF quebra a linha onde quer. */
const letters = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[^\p{L}\d]/gu, '')
    .toLowerCase();

/** Habilidade pedida na vaga vai para a frente: a ordem pode mudar. */
const skill = (type: string, text: string) =>
  type === 'SKILLS'
    ? text
        .split(/[\s,.:]+/)
        .sort()
        .join(' ')
    : text;

/** Do envio ao PDF, com as duas respostas da IA gravadas em arquivo. */
describe('Os 10 currículos fictícios (e2e)', () => {
  const generate = jest.fn();
  let t: TestApp;
  let account: Account;

  beforeAll(async () => {
    process.env.AI_LIMITS = JSON.stringify({
      models: {
        'gemini-3.5-flash-lite': { perMinute: 1000 },
        'gemini-3.8-flash': { perMinute: 1000 },
      },
    });
    t = await startApp({ generate });
  });
  beforeEach(async () => {
    account = await createAccount(t);
  });
  afterAll(async () => {
    await t.close();
    delete process.env.AI_LIMITS;
  });

  it.each(CURRICULOS.map((resume) => [resume.arquivo, resume] as const))(
    '%s',
    async (name, resume) => {
      const { analise, reescrita } = JSON.parse(
        file(`${name}.json`).toString(),
      );
      generate.mockImplementation(async (call) =>
        rawAnswer(isRewrite(call) ? reescrita : analise),
      );
      const { body } = await sendResume(t, account, file(`${name}.pdf`), {
        candidateLevel: resume.nivel,
        jobDescription: resume.vaga ?? '',
      }).expect(201);
      const call = (method: 'get' | 'post' | 'patch', route = '') =>
        t
          .http()
          [method](`/analyses/${body.id}/resume${route}`)
          .auth(account.token, { type: 'bearer' });
      const reach = (status: string) =>
        until(async () => {
          const answer = await call('get');
          return answer.body.status === status && answer.body;
        });

      // Leitura: cada texto no seu lugar.
      const read = await reach('QUESTIONS');
      const [email] = resume.contato.filter((part) => /@/.test(part as string));
      expect(read.contact).toMatchObject({
        name: resume.nome,
        title: resume.titulo ?? null,
        city: resume.contato[0].toString().replace(/ - |\//, ', '),
        phone: resume.contato[1],
        email,
      });
      expect(
        read.sections.map(({ type, title, entries }) => ({
          type,
          title,
          entries: entries.map(({ org, role, period, detail, items }) => ({
            org,
            role,
            period,
            detail,
            items: items.map(({ text }) => skill(type, text)),
          })),
        })),
      ).toEqual(
        resume.secoes.map(({ tipo, titulo, blocos, itens }) => ({
          type: tipo,
          title: titulo,
          entries: (blocos ?? [{ itens }]).map((bloco: Bloco) => ({
            org: bloco.org ?? null,
            role: bloco.cargo ?? null,
            period: bloco.periodo ?? null,
            detail: null,
            items: (bloco.itens ?? []).map((item) =>
              skill(tipo, phrase(item).texto),
            ),
          })),
        })),
      );

      // Perguntas: todas as escritas para ele passam na conferência.
      const phrases = resume.secoes
        .flatMap(({ blocos, itens }) => blocos ?? [{ itens }])
        .flatMap(({ itens }) => itens ?? [])
        .map(phrase);
      const asked = phrases.filter(({ pergunta }) => pergunta);
      expect(asked.length).toBeLessThanOrEqual(MAX_QUESTIONS);
      expect(read.questions.map(({ text }) => text)).toEqual(
        asked.map(({ pergunta }) => pergunta[1]),
      );

      await call('post', '/rewrite')
        .send({
          answers: read.questions.map(({ id }, index) => ({
            questionId: id,
            text: asked[index].resposta ?? '',
          })),
        })
        .expect(202);
      const { items } = await reach('READY');
      expect(items.length).toBeLessThanOrEqual(MAX_ITEMS);

      // Trava: cada invenção barrada pela sua regra, e nada mais.
      const found = Object.fromEntries(
        items.map(({ originalText, suggestedText, blockReason }) => [
          originalText,
          { suggestedText, blockReason },
        ]),
      );
      for (const { texto, nova, barra } of phrases) {
        if (!nova) continue;
        expect([texto, found[texto]]).toEqual([
          texto,
          {
            suggestedText: barra ? null : nova,
            blockReason: barra ?? null,
          },
        ]);
      }

      const skillPhrases = resume.secoes
        .filter(({ tipo }) => tipo === 'SKILLS')
        .flatMap(({ itens }) =>
          phrases.filter((item) => itens.includes(item.texto)),
        );
      const skills = skillPhrases.flatMap(({ texto }) =>
        texto.split(/[,.:]\s/),
      );

      // PDF: tudo o que devia estar, uma vez, e nada do que foi barrado.
      await call('patch', '/items').send({ decision: 'ACCEPTED' }).expect(200);
      for (const template of ['CLASSIC', 'COMPACT', 'DETAILED']) {
        const response = await call('get', `/pdf?template=${template}`)
          .buffer()
          .parse((stream, done) => {
            const parts: Buffer[] = [];
            stream.on('data', (part) => parts.push(part));
            stream.on('end', () => done(null, Buffer.concat(parts)));
          })
          .expect(200);
        const { lines, pages } = await t.app
          .get(PdfReaderService)
          .read(response.body);
        expect(response.headers['x-resume-pages']).toBe(String(pages));

        const printed = letters(lines.join(''));
        const expected = [
          resume.nome,
          resume.titulo,
          email as string,
          ...resume.secoes.flatMap(({ blocos }) =>
            (blocos ?? []).flatMap(({ org, cargo, periodo }) => [
              org,
              cargo,
              periodo,
            ]),
          ),
          ...skills,
          ...phrases
            .filter((item) => !skillPhrases.includes(item))
            .map(({ texto, nova, barra }) => (nova && !barra ? nova : texto)),
        ].filter(Boolean);
        expect(
          expected.filter((text) => !printed.includes(letters(text))),
        ).toEqual([]);
        for (const { nova, barra } of phrases) {
          if (barra) expect(printed).not.toContain(letters(nova));
        }
      }
    },
    30_000,
  );
});
