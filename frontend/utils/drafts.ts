const PREFIX = "respostas:";

/** Respostas ainda não enviadas, para não sumirem se a página fechar. */
export function readDraft(analysisId: string): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(PREFIX + analysisId) ?? "{}") ?? {};
  } catch {
    return {};
  }
}

export function saveDraft(analysisId: string, answers: Record<string, string>) {
  try {
    localStorage.setItem(PREFIX + analysisId, JSON.stringify(answers));
  } catch {
    // Navegador sem espaço ou em modo privado: a pessoa ainda pode enviar.
  }
}

export const clearDraft = (analysisId: string) =>
  localStorage.removeItem(PREFIX + analysisId);

/** Ao sair: outra pessoa pode usar o mesmo computador. */
export function clearAllDrafts() {
  for (const key of Object.keys(localStorage)) {
    if (key.startsWith(PREFIX)) localStorage.removeItem(key);
  }
}
