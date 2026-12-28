export const RESUME_CONFIG = {
  // Menos que isso costuma ser currículo escaneado, sem texto.
  MIN_CHARS: 100,
  MAX_CHARS: 30_000,
  MAX_PAGES: 10,
  READ_TIMEOUT_MS: 10_000,
  // Cada leitura usa uma thread; mais que isso pesa em servidor pequeno.
  MAX_PARALLEL_READS: 2,
  READER_MEMORY_MB: 192,
};

export const RESUME_ERRORS = {
  UNREADABLE:
    'Não deu para ler este PDF. Exporte de novo pelo editor em que você escreveu o currículo.',
  PROTECTED: 'Este PDF tem senha. Exporte uma versão sem senha e envie.',
  TOO_SLOW:
    'Este PDF demorou demais para ser lido. Exporte uma versão mais simples e envie.',
  SCANNED:
    'Este PDF parece escaneado: quase não há texto nele. Exporte o currículo em PDF pelo editor em que você o escreveu.',
  TOO_LONG:
    'Este currículo passa de 10 páginas ou de 30.000 caracteres. Envie uma versão menor.',
};
