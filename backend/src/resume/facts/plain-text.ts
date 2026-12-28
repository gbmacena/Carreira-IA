/** Sem acento e em minúsculas, para comparar. */
export const plain = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

export const plainWords = (text: string): string[] =>
  plain(text)
    .split(/[^a-z0-9.+#]+/)
    .map((word) => word.replace(/^\.+|\.+$/g, ''))
    .filter(Boolean);

export const singular = (word: string): string => word.replace(/s$/, '');

export const hasRoot = (words: string[], root: string): boolean =>
  words.some((word) => word.startsWith(root));
