import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { AnalysisData, Resume } from "@/types";
import api from "@/lib/api";
import { downloadFile } from "@/utils/files";
import { readDraft } from "@/utils/drafts";
import { useResume } from "@/hooks/useResume";
import { NewResume } from "../NewResume";
import { ResumeNotice } from "../ResumeNotice";

jest.mock("@/lib/api", () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), patch: jest.fn() },
}));
jest.mock("@/utils/files", () => ({
  downloadFile: jest.fn(),
  openInTab: jest.fn(),
}));

const get = api.get as jest.Mock;
const post = api.post as jest.Mock;
const patch = api.patch as jest.Mock;

const item = (id: string, change = {}) => ({
  id,
  originalText: `Original ${id}`,
  suggestedText: `Sugestão ${id}`,
  blockReason: null,
  decision: "PENDING" as const,
  editedText: null,
  ...change,
});

const resumeWith = (change: Partial<Resume> = {}): Resume => ({
  status: "READY",
  template: "CLASSIC",
  waitingUntil: null,
  errorMessage: null,
  contact: {
    name: "Lia Prado",
    title: null,
    city: null,
    email: "lia@example.com",
    phone: null,
    links: [],
  },
  sections: [
    {
      type: "EXPERIENCE",
      title: "Experiência",
      entries: [
        {
          org: "Loja Azul",
          role: "Atendente",
          items: [
            { text: "Original a", itemId: "a" },
            { text: "Original b", itemId: "b" },
          ],
        },
      ],
    },
  ],
  items: [item("a"), item("b")],
  questions: [],
  ...change,
});

const questions: Resume["questions"] = [
  { id: "q1", itemId: "a", kind: "QUANTITY", text: "Quantas pessoas?", answer: null },
  { id: "q2", itemId: "b", kind: "RESULT", text: "O que mudou?", answer: null },
];

/** Como a página monta: o aviso perto da nota e a folha usam os mesmos dados. */
function Sheet({ analysis }: { analysis: AnalysisData }) {
  const actions = useResume(analysis.resume ? analysis.id : null);
  return (
    <>
      {actions.resume && <ResumeNotice resume={actions.resume} />}
      <NewResume analysis={analysis} actions={actions} />
    </>
  );
}

const show = async (resume: Resume, analysis = {}) => {
  get.mockResolvedValue({ data: resume });
  render(
    <Sheet
      analysis={{ id: "an1", resume: { status: resume.status }, ...analysis } as unknown as AnalysisData}
    />,
  );
  await waitFor(() =>
    expect(screen.queryByText("Abrindo o currículo...")).not.toBeInTheDocument(),
  );
};
const rowOf = (id: string) =>
  screen.getByRole("group", { name: `O que fazer com: Original ${id}` }).closest("li")!;
const press = (name: string, inside: HTMLElement = document.body) =>
  fireEvent.click(within(inside).getByRole("button", { name }));

beforeEach(() => {
  jest.resetAllMocks();
  localStorage.clear();
});

describe("perguntas", () => {
  const asking = resumeWith({ status: "QUESTIONS", questions });

  it("deixa pular tudo", async () => {
    await show(asking);
    post.mockResolvedValue({ data: { status: "QUEUED" } });
    press("Gerar meu currículo");
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith("/analyses/an1/resume/rewrite", { answers: [] }),
    );
  });

  it("envia só o que foi respondido, apaga o rascunho e leva o foco ao título novo", async () => {
    await show(asking);
    fireEvent.change(screen.getByLabelText("Quantas pessoas?"), { target: { value: " 30 " } });
    fireEvent.change(screen.getByLabelText("O que mudou?"), { target: { value: "  " } });
    post.mockResolvedValue({ data: { status: "QUEUED" } });
    get.mockResolvedValue({ data: resumeWith({ status: "QUEUED", questions }) });
    press("Gerar meu currículo");

    const title = await screen.findByRole("heading", { name: "Reescrevendo os trechos" });
    expect(post.mock.calls[0][1]).toEqual({ answers: [{ questionId: "q1", text: "30" }] });
    expect(title).toHaveFocus();
    await waitFor(() => expect(readDraft("an1")).toEqual({}));
  });

  it("guarda o rascunho, e a falha no envio não o apaga", async () => {
    await show(asking);
    fireEvent.change(screen.getByLabelText("Quantas pessoas?"), { target: { value: "30" } });
    post.mockRejectedValue({ response: { status: 500 } });
    press("Gerar meu currículo");
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.getByLabelText("Quantas pessoas?")).toHaveValue("30");
    expect(readDraft("an1")).toEqual({ q1: "30" });
  });

  it("volta com o rascunho ao abrir de novo", async () => {
    localStorage.setItem("respostas:an1", JSON.stringify({ q2: "Fila menor" }));
    await show(asking);
    expect(screen.getByLabelText("O que mudou?")).toHaveValue("Fila menor");
  });

  it("lembra das palavras da vaga sem pedir que a pessoa invente", async () => {
    await show(asking, { jobMatch: { missingKeywords: ["Docker", "AWS"] } });
    expect(
      screen.getByText("A vaga cita Docker e AWS. Só cite se você usou."),
    ).toBeInTheDocument();
  });

  it("sem perguntas, oferece gerar direto", async () => {
    await show(resumeWith({ status: "QUESTIONS" }));
    expect(
      screen.getByRole("heading", { name: "Seu currículo já traz os dados principais" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Gerar meu currículo" })).toBeEnabled();
  });
});

describe("antes e depois", () => {
  it("aceitar salva só aquela frase", async () => {
    await show(resumeWith());
    patch.mockResolvedValue({ data: item("a", { decision: "ACCEPTED" }) });
    press("Aceitar", rowOf("a"));
    await screen.findByText("1 de 2 decididas");
    expect(patch).toHaveBeenCalledWith("/analyses/an1/resume/items/a", {
      decision: "ACCEPTED",
      editedText: undefined,
    });
  });

  it("se não salvar, volta ao que era e avisa", async () => {
    await show(resumeWith());
    patch.mockRejectedValue({ response: { status: 500 } });
    press("Aceitar", rowOf("a"));
    expect(await within(rowOf("a")).findByRole("alert")).toBeInTheDocument();
    expect(screen.getByText("0 de 2 decididas")).toBeInTheDocument();
    expect(within(rowOf("a")).getByRole("button", { name: "Aceitar" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });

  it("manter a original tira o risco da frase", async () => {
    await show(resumeWith({ items: [item("a", { decision: "REJECTED" }), item("b")] }));
    expect(within(rowOf("a")).getByText("Fica como estava")).toBeInTheDocument();
    expect(within(rowOf("a")).getByText("Sugestão que você não usou")).toBeInTheDocument();
    expect(within(rowOf("b")).getByText("Antes")).toBeInTheDocument();
  });

  it("editar parte da sugestão e salva o texto da pessoa", async () => {
    await show(resumeWith());
    press("Editar", rowOf("a"));
    const field = screen.getByLabelText("Sua frase");
    expect(field).toHaveValue("Sugestão a");
    fireEvent.change(field, { target: { value: "Minha  frase " } });
    patch.mockResolvedValue({
      data: item("a", { decision: "EDITED", editedText: "Minha frase" }),
    });
    press("Salvar frase");
    await waitFor(() => expect(screen.queryByRole("textbox")).not.toBeInTheDocument());
    expect(screen.getByText("Minha frase")).toBeInTheDocument();
    expect(patch.mock.calls[0][1]).toEqual({ decision: "EDITED", editedText: "Minha frase" });
    expect(within(rowOf("a")).getByRole("button", { name: "Editar" })).toHaveFocus();
  });

  it("frase recusada pela trava mostra o motivo e a resposta, sem botão de aceitar", async () => {
    await show(
      resumeWith({
        items: [item("a", { suggestedText: null, blockReason: "NUMBER" }), item("b")],
        questions: [{ ...questions[0], answer: "Umas 30" }],
      }),
    );
    const row = within(rowOf("a"));
    expect(row.getByText(/trazia um número que você não escreveu/)).toBeInTheDocument();
    expect(row.getByText(/Você respondeu “Umas 30”/)).toBeInTheDocument();
    expect(row.queryByRole("button", { name: "Aceitar" })).not.toBeInTheDocument();
    expect(row.getByRole("button", { name: "Editar" })).toBeInTheDocument();
  });

  it("frase que a IA devolveu igual aparece com a resposta e o botão de editar", async () => {
    await show(
      resumeWith({
        items: [item("a", { suggestedText: null }), item("b")],
        questions: [{ ...questions[0], answer: "Umas 30" }],
      }),
    );
    const row = within(rowOf("a"));
    expect(row.getByText("A IA não mudou esta frase.")).toBeInTheDocument();
    expect(row.getByText(/Você respondeu “Umas 30”/)).toBeInTheDocument();
    expect(row.getByRole("button", { name: "Editar" })).toBeInTheDocument();
    expect(row.queryByRole("button", { name: "Aceitar" })).not.toBeInTheDocument();
  });

  it("quando nenhuma frase mudou, todas podem ser editadas", async () => {
    await show(
      resumeWith({
        items: [item("a", { suggestedText: null }), item("b", { suggestedText: null })],
      }),
    );
    expect(screen.getByText(/não mudou nenhuma frase. Edite as que quiser/)).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Editar" })).toHaveLength(2);
  });

  it("sem nenhum trecho, não promete edição", async () => {
    await show(resumeWith({ sections: [], items: [] }));
    expect(screen.getByText(/Não há frases para mudar/)).toBeInTheDocument();
    expect(screen.queryByText(/Edite/)).not.toBeInTheDocument();
  });

  it("aceitar todas usa uma chamada só", async () => {
    await show(resumeWith());
    patch.mockResolvedValue({ data: {} });
    get.mockResolvedValue({
      data: resumeWith({
        items: [item("a", { decision: "ACCEPTED" }), item("b", { decision: "ACCEPTED" })],
      }),
    });
    press("Aceitar todas");
    await screen.findByText("2 de 2 decididas");
    expect(patch.mock.calls).toEqual([
      ["/analyses/an1/resume/items", { decision: "ACCEPTED" }],
    ]);
    expect(screen.queryByRole("button", { name: /Aceitar (todas|as que)/ })).not.toBeInTheDocument();
  });
});

describe("PDF", () => {
  const pdf = (pages: number) => ({
    data: new Blob(["%PDF"]),
    headers: {
      "content-disposition":
        "attachment; filename=\"curriculo.pdf\"; filename*=UTF-8''Curr%C3%ADculo%20-%20Lia%20Prado.pdf",
      "x-resume-pages": String(pages),
    },
  });

  it("baixa com o nome da pessoa e avisa das frases sem decisão", async () => {
    await show(resumeWith());
    expect(
      screen.getByText("2 frases estão sem decisão e saem como estavam no original."),
    ).toBeInTheDocument();
    get.mockResolvedValue(pdf(1));
    press("Baixar PDF");
    await waitFor(() =>
      expect(downloadFile).toHaveBeenCalledWith(expect.any(Blob), "Currículo - Lia Prado.pdf"),
    );
    expect(screen.queryByText(/passou de 1 página/)).not.toBeInTheDocument();
  });

  it.each([
    ["COMPACT" as const, true],
    ["CLASSIC" as const, false],
  ])("%s com 2 páginas avisa: %s", async (template, warns) => {
    await show(resumeWith({ template }));
    get.mockResolvedValue(pdf(2));
    press("Baixar PDF");
    await waitFor(() => expect(downloadFile).toHaveBeenCalled());
    expect(screen.queryAllByText(/passou de 1 página/)).toHaveLength(warns ? 1 : 0);
  });

  it("volta ao visual anterior quando a troca não salva", async () => {
    await show(resumeWith());
    patch.mockRejectedValue({ response: { status: 500 } });
    fireEvent.click(screen.getByRole("radio", { name: /Detalhado/ }));
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /Clássico/ })).toBeChecked();
  });
});

describe("aviso perto da nota", () => {
  it.each<[string, Partial<Resume>, string]>([
    ["Faltam 2 perguntas para o currículo novo.", { status: "QUESTIONS", questions }, "Responder"],
    [
      "Falta responder 1 pergunta para o currículo novo.",
      { status: "QUESTIONS", questions: [questions[0]] },
      "Responder",
    ],
    ["Seu currículo novo já pode ser gerado.", { status: "QUESTIONS" }, "Ir para lá"],
    ["A IA está reescrevendo os trechos.", { status: "PROCESSING" }, "Acompanhar"],
    ["O antes e depois está pronto.", { status: "READY" }, "Conferir as frases"],
    ["A reescrita não terminou.", { status: "FAILED" }, "Ver o que fazer"],
  ])("%s", async (text, change, link) => {
    await show(resumeWith(change));
    expect(screen.getByText(text)).toBeInTheDocument();
    const target = screen.getByRole("link", { name: link }).getAttribute("href")!;
    expect(document.querySelector(target)).toBeInTheDocument();
  });
});

describe("foco no fim da reescrita", () => {
  const finish = async () => {
    get.mockResolvedValue({ data: resumeWith() });
    await act(() => jest.advanceTimersByTimeAsync(60_000));
    return screen.getByRole("heading", { name: "Antes e depois" });
  };
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("vai para o título novo de quem esperava ali", async () => {
    await show(resumeWith({ status: "PROCESSING" }));
    screen.getByRole("heading", { name: "Reescrevendo os trechos" }).focus();
    expect(await finish()).toHaveFocus();
  });

  it("não tira o foco de quem está em outro lugar", async () => {
    await show(resumeWith({ status: "PROCESSING" }));
    expect(await finish()).not.toHaveFocus();
  });
});

describe("situações", () => {
  it("sem cota, diz que fica para mais tarde", async () => {
    await show(resumeWith({ status: "QUEUED", waitingUntil: "2027-01-01T08:00:00Z" }));
    expect(screen.getByRole("heading", { name: "Muita gente usando agora" })).toBeInTheDocument();
    expect(screen.getByText(/Suas respostas estão salvas/)).toBeInTheDocument();
  });

  it("falhou: tenta de novo sem pedir as respostas outra vez", async () => {
    await show(resumeWith({ status: "FAILED", errorMessage: "Falhou" }));
    post.mockResolvedValue({ data: { status: "QUEUED" } });
    press("Tentar de novo");
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith("/analyses/an1/resume/rewrite", { answers: [] }),
    );
  });

  it("falhou: ainda baixa com as frases originais", async () => {
    await show(resumeWith({ status: "FAILED", errorMessage: "Falhou" }));
    get.mockResolvedValue({ data: new Blob(["%PDF"]), headers: {} });
    press("Baixar com as frases originais");
    await waitFor(() => expect(downloadFile).toHaveBeenCalled());
  });

  it("análise antiga pede um novo envio e não consulta a API", () => {
    render(<Sheet analysis={{ id: "velha", resume: null } as AnalysisData} />);
    expect(screen.getByRole("link", { name: "Enviar de novo" })).toHaveAttribute(
      "href",
      "/dashboard",
    );
    expect(get).not.toHaveBeenCalled();
  });

  it("se não carregar, oferece carregar de novo", async () => {
    get.mockRejectedValueOnce(new Error("rede"));
    render(
      <Sheet
        analysis={{ id: "an1", resume: { status: "READY" } } as unknown as AnalysisData}
      />,
    );
    get.mockResolvedValue({ data: resumeWith() });
    fireEvent.click(await screen.findByRole("button", { name: "Carregar de novo" }));
    expect(await screen.findByRole("heading", { name: "Antes e depois" })).toBeInTheDocument();
  });
});
