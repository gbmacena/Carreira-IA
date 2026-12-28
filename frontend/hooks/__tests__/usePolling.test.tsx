import { renderHook } from "@testing-library/react";
import { Analysis } from "@/types";
import { pollingInterval, usePolling } from "../usePolling";

const analysis = (status: string, waitingUntil: string | null = null) =>
  ({ status, waitingUntil }) as Analysis;
const LATER = "2026-12-28T08:05:00.000Z";

describe("consulta automática", () => {
  it.each([
    ["nada em aberto", [analysis("COMPLETED"), analysis("FAILED")], null],
    ["em leitura", [analysis("PROCESSING")], 3000],
    ["currículo novo na fila", [{ status: "QUEUED" }], 3000],
    ["currículo novo pronto", [{ status: "READY" }], null],
    ["esperando a cota", [analysis("PENDING", LATER)], 30000],
    [
      "uma espera a cota e outra está na fila",
      [analysis("PENDING", LATER), analysis("PENDING")],
      3000,
    ],
  ])("%s", (_, analyses, interval) => {
    expect(pollingInterval(analyses)).toBe(interval);
  });

  it("troca o ritmo e para no fim", () => {
    jest.useFakeTimers();
    const load = jest.fn();
    const { rerender } = renderHook(
      ({ interval }) => usePolling(load, interval),
      { initialProps: { interval: 3000 as number | null } },
    );
    jest.advanceTimersByTime(6000);
    expect(load).toHaveBeenCalledTimes(2);

    rerender({ interval: 30000 });
    jest.advanceTimersByTime(29000);
    expect(load).toHaveBeenCalledTimes(2);
    jest.advanceTimersByTime(1000);
    expect(load).toHaveBeenCalledTimes(3);

    rerender({ interval: null });
    jest.advanceTimersByTime(60000);
    expect(load).toHaveBeenCalledTimes(3);
    jest.useRealTimers();
  });
});
