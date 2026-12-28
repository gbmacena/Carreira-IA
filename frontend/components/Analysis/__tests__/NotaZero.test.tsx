import { render, screen } from "@testing-library/react";
import { AnalysisHeader } from "../AnalysisHeader";
import { ATSScore } from "../ATSScore";
import { AnalysisData } from "@/types/analysis";

const analysis = (scores: Partial<AnalysisData>) =>
  ({
    fileName: "curriculo.pdf",
    createdAt: "2026-12-27T12:00:00Z",
    ...scores,
  }) as AnalysisData;

describe("nota zero", () => {
  it("aparece na nota geral e na triagem automática", () => {
    const zero = analysis({ overallScore: 0, atsScore: 0 });
    render(
      <>
        <AnalysisHeader analysis={zero} isCompleted />
        <ATSScore analysis={zero} />
      </>,
    );

    expect(screen.getByText("Precisa melhorar")).toBeInTheDocument();
    expect(screen.queryByText("Sem nota geral")).not.toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Triagem automática (ATS)" }),
    ).toBeInTheDocument();
  });

  it("é diferente de não ter nota", () => {
    const none = analysis({ overallScore: null, atsScore: null });
    render(
      <>
        <AnalysisHeader analysis={none} isCompleted />
        <ATSScore analysis={none} />
      </>,
    );

    expect(screen.getByText("Sem nota geral")).toBeInTheDocument();
    expect(screen.queryByText("Triagem automática (ATS)")).toBeNull();
  });
});
