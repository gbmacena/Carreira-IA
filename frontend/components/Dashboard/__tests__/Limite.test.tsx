import { act, render, screen } from "@testing-library/react";
import { ProcessingState } from "@/components/Analysis/AnalysisStates";
import DashboardPage from "@/app/dashboard/page";
import api from "@/lib/api";
import { Analysis } from "@/types";

jest.mock("@/lib/api", () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn() },
}));
const router = { push: jest.fn() };
jest.mock("next/navigation", () => ({ useRouter: () => router }));
const auth = { user: { id: "p1", name: "Pessoa" }, logout: jest.fn() };
jest.mock("@/context/AuthContext", () => ({ useAuth: () => auth }));

const waiting = {
  id: "a1",
  fileName: "curriculo.pdf",
  status: "PENDING",
  createdAt: "2026-12-27T20:00:00.000Z",
  waitingUntil: "2026-12-28T08:05:00.000Z",
} as Analysis;
const usage = (resumesLeft: number) => ({
  resumesLeft,
  resumesPerDay: 3,
  resetsAt: new Date(2026, 11, 28, 0, 0).toISOString(),
});

let answers: Record<string, unknown>;
const open = async () => {
  (api.get as jest.Mock).mockImplementation(async (url: string) => {
    if (!answers[url]) throw new Error("fora do ar");
    return { data: answers[url] };
  });
  await act(async () => {
    render(<DashboardPage />);
  });
};

describe("limite e espera no painel", () => {
  it.each([
    [2, "Hoje você ainda pode enviar 2 currículos."],
    [1, "Hoje você ainda pode enviar 1 currículo."],
    [
      0,
      "Você já usou os 3 currículos de hoje. Pode enviar de novo a partir das 00:00.",
    ],
  ])("com %i restantes", async (left, text) => {
    answers = { "/analyses": [], "/usage": usage(left) };
    await open();
    expect(screen.getByText(text)).toBeInTheDocument();
  });

  it("mostra em que ponto está o currículo novo", async () => {
    const done = { ...waiting, status: "COMPLETED", waitingUntil: null };
    answers = { "/analyses": [{ ...done, resumeStatus: "QUESTIONS" }] };
    await open();
    expect(screen.getByText("Falta gerar o currículo novo")).toBeInTheDocument();
  });

  it("sem resposta de /usage, o painel segue sem o aviso", async () => {
    answers = { "/analyses": [waiting] };
    await open();
    expect(screen.queryByText(/ainda pode enviar|já usou/)).toBeNull();
    expect(screen.getByText("curriculo.pdf")).toBeInTheDocument();
  });

  it("conta de novo quando uma análise falha", async () => {
    jest.useFakeTimers();
    answers = {
      "/analyses": [{ ...waiting, waitingUntil: null }],
      "/usage": usage(2),
    };
    await open();
    answers = {
      "/analyses": [{ ...waiting, status: "FAILED", waitingUntil: null }],
      "/usage": usage(3),
    };
    await act(() => jest.advanceTimersByTimeAsync(3000));
    expect(screen.getByText(/enviar 3 currículos/)).toBeInTheDocument();
    jest.useRealTimers();
  });

  it("avisa na lista e na análise que fica pronta mais tarde", async () => {
    answers = { "/analyses": [waiting], "/usage": usage(2) };
    await open();
    expect(screen.getByText("Fica pronta mais tarde")).toBeInTheDocument();

    render(<ProcessingState analysis={waiting} />);
    expect(screen.getByText("Muita gente usando agora")).toBeInTheDocument();
  });
});
