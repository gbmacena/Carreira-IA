/** Frase impressa com um trecho riscado e a nota escrita à caneta. */
export interface FraseCorrigida {
  antes?: string;
  riscada: string;
  depois?: string;
  /** Uma linha da caneta por item. */
  nota: string[];
  legenda?: string;
  /** O que a IA perguntou e a pessoa respondeu antes da frase nova. */
  conversa?: { pergunta: string; resposta: string };
}

export const FRASES: Record<
  "inicial" | "entrar" | "criarConta" | "painelVazio",
  FraseCorrigida
> = {
  inicial: {
    riscada: "Responsável pelos relatórios da equipe de vendas.",
    nota: [
      "Montei o relatório que a equipe",
      "de vendas abre toda segunda.",
    ],
    conversa: {
      pergunta: "Quem usa esses relatórios?",
      resposta: "Eu monto, e a equipe de vendas abre toda segunda.",
    },
  },
  entrar: {
    riscada: "Começar do zero.",
    nota: ["Continue de onde parou. Suas análises estão aqui."],
  },
  criarConta: {
    antes: "Meu currículo ainda",
    riscada: "não está pronto.",
    nota: ["Tudo bem. Envie como está e melhore a partir daí."],
  },
  painelVazio: {
    riscada: "Um dia",
    depois: "eu arrumo meu currículo.",
    nota: ["Pode ser hoje, uma seção de cada vez."],
  },
};
