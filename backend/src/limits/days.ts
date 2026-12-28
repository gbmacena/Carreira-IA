export const PERSON_ZONE = 'America/Sao_Paulo';
/** O dia da cota do Gemini vira à meia-noite do Pacífico, com horário de verão. */
export const MODEL_ZONE = 'America/Los_Angeles';

const HOUR = 60 * 60_000;

/** O dia, como `2026-12-27`, no fuso pedido. */
export function dayIn(zone: string, moment: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(moment);
}

/** Primeiro instante do dia seguinte no fuso pedido. */
export function nextDayStart(zone: string, moment: Date): Date {
  const today = dayIn(zone, moment);
  // Dias de mudança de horário têm 23 ou 25 horas: procura em vez de somar 24.
  let before = moment.getTime();
  let after = before + 26 * HOUR;
  while (after - before > 1) {
    const middle = Math.floor((before + after) / 2);
    if (dayIn(zone, new Date(middle)) === today) before = middle;
    else after = middle;
  }
  return new Date(after);
}
