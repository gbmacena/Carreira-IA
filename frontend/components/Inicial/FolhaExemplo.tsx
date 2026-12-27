import { NotaCirculada } from "@/components/papel/Caneta";

const SECOES = [
  {
    titulo: "Resumo profissional",
    corpo: (
      <p>
        Desenvolvedora comprometida, com facilidade para trabalhar em equipe e
        vontade de aprender novas tecnologias.
      </p>
    ),
    comentario:
      "Não diz o que você constrói nem há quanto tempo. Troque por cargo, anos de experiência e área.",
  },
  {
    titulo: "Experiência",
    corpo: (
      <>
        <p className="font-bold">
          Desenvolvedora júnior, Transportes Serra Azul
        </p>
        <p className="text-lapis">Março de 2024 até hoje</p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>Desenvolvimento de telas em React.</li>
          <li>Manutenção do sistema de rastreio de entregas.</li>
          <li>Participação em reuniões com o time de operação.</li>
        </ul>
      </>
    ),
    comentario:
      "São tarefas, não resultados. O que melhorou no rastreio depois do seu trabalho? Conte isso primeiro.",
  },
  {
    titulo: "Habilidades",
    corpo: <p>React, JavaScript, TypeScript, Git, Figma, SQL, Scrum, inglês.</p>,
    comentario:
      "Boa base. Separe o que usa todo dia do que só estudou, e diga o que faz em inglês.",
  },
];

export function FolhaExemplo() {
  return (
    <div className="folha">
      <div className="linha-folha border-b">
        <div>
          <p className="text-[clamp(2rem,1.2rem+2.6vw,3.5rem)] font-extrabold leading-none tracking-[-0.03em]">
            Marina Duarte
          </p>
          <p className="mt-3">Desenvolvedora front-end, Joinville, SC</p>
        </div>
        <div className="flex items-center gap-4">
          <NotaCirculada
            valor="59"
            descricao="Nota geral do exemplo: 59 de 100"
            className="text-6xl"
          />
          <p className="caneta leading-tight">
            Regular.
            <br />
            Falta impacto.
          </p>
        </div>
      </div>
      {SECOES.map((secao) => (
        <div key={secao.titulo} className="linha-folha border-b last:border-b-0">
          <div>
            <h3 className="mb-2 text-xl font-extrabold">{secao.titulo}</h3>
            {secao.corpo}
          </div>
          <p className="caneta">{secao.comentario}</p>
        </div>
      ))}
    </div>
  );
}
