/** Desiste de esperar depois do prazo. A operação em si não é cancelada. */
export async function withTimeout<T>(
  operation: Promise<T>,
  ms: number,
): Promise<T> {
  let timer: NodeJS.Timeout;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`sem resposta em ${ms} ms`)), ms);
  });

  try {
    return await Promise.race([operation, deadline]);
  } finally {
    clearTimeout(timer);
  }
}
