const KEEP_MS = 60_000;

export function downloadFile(file: Blob, name: string) {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), KEEP_MS);
}

/**
 * Abre a aba no clique e só depois busca o arquivo: aberta mais tarde, o
 * navegador trataria como propaganda e bloquearia.
 */
export async function openInTab(
  create: (deliver: (file: Blob, name: string) => void) => Promise<void>,
) {
  const tab = window.open("", "_blank");
  try {
    await create((file, name) => {
      if (!tab) return downloadFile(file, name);
      const url = URL.createObjectURL(file);
      tab.location.href = url;
      setTimeout(() => URL.revokeObjectURL(url), KEEP_MS);
    });
  } catch {
    tab?.close();
  }
}
