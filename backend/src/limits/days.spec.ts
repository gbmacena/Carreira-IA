import { dayIn, MODEL_ZONE, nextDayStart, PERSON_ZONE } from './days';

describe('dias dos limites', () => {
  const next = (zone: string, moment: string) =>
    nextDayStart(zone, new Date(moment)).toISOString();

  it('o dia da pessoa vira à meia-noite de Brasília', () => {
    expect(dayIn(PERSON_ZONE, new Date('2026-12-28T02:59:59Z'))).toBe(
      '2026-12-27',
    );
    expect(dayIn(PERSON_ZONE, new Date('2026-12-28T03:00:00Z'))).toBe(
      '2026-12-28',
    );
    expect(next(PERSON_ZONE, '2026-12-28T02:59:59Z')).toBe(
      '2026-12-28T03:00:00.000Z',
    );
  });

  it.each([
    ['no inverno de lá', '2026-12-27T20:00:00Z', '2026-12-28T08:00:00.000Z'],
    ['no verão de lá', '2026-07-01T20:00:00Z', '2026-07-02T07:00:00.000Z'],
    // 8 de março de 2026 tem 23 horas, e 1º de novembro, 25.
    ['no dia de 23 horas', '2026-03-08T08:00:00Z', '2026-03-09T07:00:00.000Z'],
    ['no dia de 25 horas', '2026-11-01T07:00:00Z', '2026-11-02T08:00:00.000Z'],
    ['na própria virada', '2026-12-28T08:00:00Z', '2026-12-29T08:00:00.000Z'],
  ])('a cota do modelo vira à meia-noite do Pacífico %s', (_, now, start) => {
    expect(next(MODEL_ZONE, now)).toBe(start);
  });
});
