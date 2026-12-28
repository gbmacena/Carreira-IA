import { act, renderHook } from "@testing-library/react";
import { useAnalysis } from "../useAnalysis";
import api from "@/lib/api";

jest.mock("@/lib/api", () => ({
  __esModule: true,
  default: { get: jest.fn(), delete: jest.fn() },
}));
const logout = jest.fn();
jest.mock("@/context/AuthContext", () => ({
  useAuth: () => ({ logout }),
}));

describe("useAnalysis", () => {
  it("lista e exclui pelas rotas de análises", async () => {
    (api.get as jest.Mock).mockResolvedValue({
      data: [{ id: "a1", status: "COMPLETED" }],
    });
    (api.delete as jest.Mock).mockResolvedValue({ status: 204 });
    const { result } = renderHook(() => useAnalysis());

    await act(() => result.current.loadHistory());
    expect(api.get).toHaveBeenCalledWith("/analyses");
    expect(result.current.analyses).toHaveLength(1);

    await act(() => result.current.deleteAnalysis("a1"));
    expect(api.delete).toHaveBeenCalledWith("/analyses/a1");
  });
});
