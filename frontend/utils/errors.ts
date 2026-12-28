interface AnalysisFailure {
  title: string;
  details: string;
  /** Texto original, só quando não reconhecemos o motivo. */
  original?: string;
}

/** Caminho de arquivo ou nome de variável de ambiente: não interessa a quem lê. */
const INTERNAL_DETAIL = /\/[\w.-]+\/|[A-Z]+_[A-Z_]+/;

/**
 * Explica a falha gravada pelo worker (textos em
 * backend/src/shared/config/constants.config.ts). A ordem importa: a mensagem de
 * chave de API inválida também fala em "limite", mas não é limite de uso.
 */
export const describeFailure = (
  errorMessage?: string | null,
): AnalysisFailure => {
  let message = errorMessage?.trim() ?? "";

  try {
    const parsed = JSON.parse(message);
    if (parsed?.error) {
      message = String(parsed.error.message || parsed.error.code || message);
    }
  } catch {}

  if (/autentica|authentication|unauthorized|free tier|\bAPIs?\b/i.test(message)) {
    return {
      title: "O serviço de IA falhou",
      details:
        "O problema não é o seu currículo. Espere alguns minutos e envie de novo.",
    };
  }

  if (/limite|quota|token|rate.?limit/i.test(message)) {
    return {
      title: "O limite de análises foi atingido",
      details:
        "O serviço de IA não está aceitando mais currículos agora. Envie de novo mais tarde.",
    };
  }

  if (/filtro de segurança/i.test(message)) {
    return {
      title: "A IA não aceitou este texto",
      details:
        "O filtro de segurança dela barrou a leitura. Revise o texto do currículo e da vaga e envie de novo.",
    };
  }

  if (/muito curto/i.test(message)) {
    return {
      title: "Quase não há texto neste PDF",
      details:
        "O arquivo pode ser uma imagem escaneada. Tente selecionar o texto no PDF: se não der, exporte de novo pelo editor em que você escreveu o currículo.",
    };
  }

  if (/PDF|arquivo/.test(message)) {
    return {
      title: "Não deu para ler este PDF",
      details:
        "O arquivo pode estar corrompido ou protegido. Exporte de novo pelo editor em que você escreveu o currículo e envie outra vez.",
    };
  }

  if (/interrompida/i.test(message)) {
    return {
      title: "A leitura foi interrompida",
      details: "Ela não vai continuar sozinha. Envie o currículo de novo.",
    };
  }

  if (/conexão|connection|network|timeout/i.test(message)) {
    return {
      title: "O serviço de IA não respondeu",
      details:
        "A conexão caiu durante a leitura. Espere alguns minutos e envie de novo.",
    };
  }

  return {
    title: "A análise parou no meio",
    details:
      "Algo deu errado durante a leitura. Envie o currículo de novo. Se repetir, tente mais tarde.",
    original:
      message &&
      !message.startsWith("Erro ao processar análise") &&
      !INTERNAL_DETAIL.test(message)
        ? message.slice(0, 200)
        : undefined,
  };
};

/** Mensagem de uma chamada que falhou: a da API quando existe, ou a de conexão. */
export const requestErrorMessage = (err: any, fallback: string): string => {
  const message = err?.response?.data?.message;

  if (message) {
    return (Array.isArray(message) ? message.join(". ") : String(message))
      .replace(/em aproximadamente (\d+) hora\(s\)/, (_, hours) =>
        hours === "1" ? "em cerca de 1 hora" : `em cerca de ${hours} horas`,
      );
  }

  if (err?.code === "ECONNABORTED") {
    return "O servidor demorou demais para responder. Tente de novo em instantes.";
  }

  if (err && !err.response && (err.request || err.message === "Network Error")) {
    return "Não foi possível falar com o servidor. Confira sua conexão e tente de novo.";
  }

  return fallback;
};
