import { MAX_CHARACTERS, planRewrite } from './rewrite-plan';

const resume = (items: { text: string; answer?: string; scope?: string }[]) =>
  ({
    items: items.map(({ text, answer, scope = 'Loja | 2023' }, index) => ({
      id: `item-${index}`,
      originalText: text,
      answerScope: scope,
      question: answer === undefined ? null : { text: 'Quantos?', answer },
    })),
    structure: [
      {
        type: 'PROFILE',
        entries: [{ items: [{ text: '', itemId: 'item-0' }] }],
      },
      {
        type: 'EXPERIENCE',
        entries: [{ items: [{ text: '', itemId: 'item-1' }] }],
      },
    ],
    analysis: { jobDescription: 'Vaga', jobMatch: { missingKeywords: ['x'] } },
  }) as any;
const ids = (planned: ReturnType<typeof planRewrite>) =>
  planned.map(({ itemId }) => itemId);

describe('planRewrite', () => {
  it('no máximo 25 trechos, e quem tem resposta entra primeiro', () => {
    const items = Array.from({ length: 40 }, (_, i) => ({
      text: `Trecho ${i}`,
      answer: i === 39 ? '40 lojas' : i === 38 ? null : undefined,
    }));
    const planned = ids(planRewrite(resume(items)));
    expect(planned).toHaveLength(25);
    expect(planned.slice(0, 3)).toEqual(['item-39', 'item-0', 'item-1']);
    expect(planned).not.toContain('item-38');
  });

  it('para no teto de texto, contando cabeçalho e resposta', () => {
    const items = Array.from({ length: 12 }, () => ({
      text: 'x'.repeat(700),
      scope: 'y'.repeat(300),
    }));
    const planned = planRewrite(resume(items));
    const size = JSON.stringify(planned.map(({ request }) => request)).length;
    // O perfil vai sem cabeçalho; sobram 8 dos outros.
    expect(planned).toHaveLength(9);
    expect(size).toBeLessThan(MAX_CHARACTERS * 1.1);
  });

  it('o perfil é conferido com tudo; o resto, só com o próprio cabeçalho', () => {
    const [profile, job] = planRewrite(
      resume([{ text: 'Resumo', scope: 'tudo' }, { text: 'Trecho' }]),
    );
    expect(profile.request).toEqual({ id: 't1', texto: 'Resumo' });
    expect(profile.source).toMatchObject({ wholeResume: 'tudo' });
    expect(job.request).toMatchObject({ cabecalho: 'Loja | 2023' });
    expect(job.source).toMatchObject({
      head: 'Loja | 2023',
      job: 'Vaga',
      missingKeywords: ['x'],
    });
    expect(job.source).not.toHaveProperty('wholeResume');
  });

  it.each([
    ['Reduzi o prazo', '2023 – atual', 'passado', 'present'],
    [
      'Desenvolvimento de telas',
      '2023 – atual',
      'presente ou passado',
      'present',
    ],
    ['Cuido do caixa', '2023 – atual', 'presente', 'present'],
    ['Desenvolvimento de telas', '2019 – 2021', 'passado', 'past'],
    ['Desenvolvimento de telas', null, undefined, null],
  ])('tempo verbal de "%s" em %s: %s', (text, period, tempo, expected) => {
    const data = resume([{ text: 'Resumo' }, { text }]);
    data.structure[1].entries[0].period = period;
    const [, job] = planRewrite(data);
    expect(job.request.tempo).toBe(tempo);
    expect(job.source.period).toBe(expected);
  });
});
