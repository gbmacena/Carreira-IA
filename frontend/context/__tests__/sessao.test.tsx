import { act, render, screen, waitFor } from "@testing-library/react";
import type { AxiosAdapter, InternalAxiosRequestConfig } from "axios";

const router = { push: jest.fn() };
jest.mock("next/navigation", () => ({ useRouter: () => router }));

const LIA = { id: "p1", name: "Lia Prado", email: "lia@example.com" };

type Answer = { status: number; data?: unknown } | "fora do ar";
let calls: { url: string; token?: string }[];
let server: (url: string, token?: string) => Answer | Promise<Answer>;

/** Cada teste começa com a página recém-aberta: nada na memória. */
async function openPage() {
  jest.resetModules();
  // As cópias do teste e da página precisam ser a mesma.
  jest.doMock("react", () => React);
  jest.doMock("axios", () => {
    const real = jest.requireActual("axios");
    const adapter: AxiosAdapter = async (config: InternalAxiosRequestConfig) => {
      const url = `${config.baseURL}${config.url}`.replace(/^http:\/\/[^/]+/, "");
      const token = config.headers.Authorization as string | undefined;
      calls.push({ url, token });
      const answer = await server(url, token);
      if (answer === "fora do ar") throw new real.AxiosError("rede", "ERR_NETWORK", config);
      const response = { data: {}, statusText: "", headers: {}, config, ...answer };
      if (answer.status >= 400) {
        throw new real.AxiosError("erro", "", config, null, response);
      }
      return response;
    };
    return {
      ...real,
      __esModule: true,
      default: { create: (options: object) => real.create({ ...options, adapter }) },
    };
  });
  const { default: api } = await import("@/lib/api");
  const { AuthProvider, useAuth } = await import("@/context/AuthContext");
  let auth!: ReturnType<typeof useAuth>;
  const Page = () => {
    auth = useAuth();
    return <p>{auth.loading ? "abrindo" : (auth.user?.name ?? "sem sessão")}</p>;
  };
  render(
    <AuthProvider>
      <Page />
    </AuthProvider>,
  );
  return { api, auth: () => auth };
}
const React = jest.requireActual("react");
const refreshes = () => calls.filter(({ url }) => url === "/api/auth/refresh");

beforeEach(() => {
  calls = [];
  localStorage.clear();
  router.push.mockClear();
  server = (url, token) => {
    if (/auth\/(login|register|refresh)$/.test(url)) {
      return { status: 200, data: { user: LIA, accessToken: "acesso" } };
    }
    if (url.endsWith("/logout")) return { status: 204 };
    return token === "Bearer acesso" ? { status: 200 } : { status: 401 };
  };
});

describe("sessão", () => {
  it("sem sessão, abre na hora e não chama a API", async () => {
    await openPage();
    expect(await screen.findByText("sem sessão")).toBeInTheDocument();
    expect(calls).toEqual([]);
  });

  it("entrar não deixa token ao alcance do JavaScript", async () => {
    const { api, auth } = await openPage();
    await act(() => auth().login("lia@example.com", "senha"));
    expect(screen.getByText("Lia Prado")).toBeInTheDocument();
    expect(JSON.stringify({ ...localStorage }) + document.cookie).not.toContain("acesso");

    await api.get("/analyses");
    expect(calls.slice(-1)).toEqual([{ url: "/analyses", token: "Bearer acesso" }]);
  });

  it("apaga os tokens que a versão antiga deixou", async () => {
    localStorage.setItem("accessToken", "velho");
    localStorage.setItem("refreshToken", "velho");
    document.cookie = "accessToken=velho; path=/";
    document.cookie = "refreshToken=velho; path=/";
    await openPage();
    await screen.findByText("sem sessão");
    expect({ ...localStorage }).toEqual({});
    expect(document.cookie).toBe("");
  });

  it("ao recarregar, volta pelo cookie, e os pedidos juntos renovam uma vez só", async () => {
    localStorage.setItem("sessao", "1");
    const { api } = await openPage();
    await act(() => Promise.all([api.get("/analyses"), api.get("/usage")]));
    expect(screen.getByText("Lia Prado")).toBeInTheDocument();
    expect(refreshes()).toHaveLength(1);
    expect(calls).toHaveLength(3);
  });

  it("acesso vencido: renova e repete o pedido uma vez", async () => {
    const { api, auth } = await openPage();
    await act(() => auth().login("lia@example.com", "senha"));
    const answer = server;
    let expired = true;
    server = (url, token) => {
      if (url === "/analyses" && expired) {
        expired = false;
        return { status: 401 };
      }
      return answer(url, token);
    };
    await act(async () => {
      expect((await api.get("/analyses")).status).toBe(200);
    });
    expect(refreshes()).toHaveLength(1);
  });

  it("cookie recusado encerra a sessão", async () => {
    localStorage.setItem("sessao", "1");
    server = () => ({ status: 401 });
    await openPage();
    expect(await screen.findByText("sem sessão")).toBeInTheDocument();
    expect(localStorage.getItem("sessao")).toBeNull();
  });

  it("servidor fora do ar não encerra a sessão, e o nome chega quando ele volta", async () => {
    localStorage.setItem("sessao", "1");
    const answer = server;
    server = () => "fora do ar";
    const { api } = await openPage();
    expect(await screen.findByText("Carregando...")).toBeInTheDocument();
    expect(localStorage.getItem("sessao")).toBe("1");

    server = answer;
    await act(() => api.get("/analyses"));
    expect(screen.getByText("Lia Prado")).toBeInTheDocument();
  });

  it("servidor dormindo: a página abre depois de 10 segundos", async () => {
    localStorage.setItem("sessao", "1");
    server = () => new Promise(() => {});
    jest.useFakeTimers();
    try {
      await openPage();
      expect(screen.getByText("abrindo")).toBeInTheDocument();
      act(() => void jest.advanceTimersByTime(10000));
      expect(screen.getByText("Carregando...")).toBeInTheDocument();
    } finally {
      jest.useRealTimers();
    }
  });

  it("sair encerra na hora, avisa a API e apaga os rascunhos", async () => {
    const { auth } = await openPage();
    await act(() => auth().login("lia@example.com", "senha"));
    localStorage.setItem("respostas:an1", "{}");
    act(() => auth().logout());
    expect(screen.getByText("sem sessão")).toBeInTheDocument();
    expect({ ...localStorage }).toEqual({});
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/"));
    expect(calls.slice(-1)[0].url).toBe("/api/auth/logout");
  });

  it("sair em outra aba encerra esta também", async () => {
    const { api, auth } = await openPage();
    await act(() => auth().login("lia@example.com", "senha"));
    localStorage.removeItem("sessao");
    act(() => {
      window.dispatchEvent(new StorageEvent("storage", { key: "sessao", newValue: null }));
    });
    expect(screen.getByText("sem sessão")).toBeInTheDocument();
    server = (_, token) => ({ status: token ? 200 : 401 });
    await expect(api.get("/analyses")).rejects.toThrow();
  });
});
