import { readFileSync } from 'fs';
import * as path from 'path';
import { analysisAnswer } from './gemini-falso';
import { Account, createAccount, startApp, TestApp } from './helpers';
import { buildPdf } from './pdf';

const example = readFileSync(
  path.join(__dirname, 'curriculos/pleno-full-stack.pdf'),
);

describe('Análises (e2e)', () => {
  const analyze = jest.fn();
  let t: TestApp;
  let account: Account;

  beforeAll(async () => {
    t = await startApp({ analyze });
  });
  beforeEach(async () => {
    analyze.mockReset().mockResolvedValue(analysisAnswer());
    account = await createAccount(t);
  });
  afterAll(() => t.close());

  const send = (file: Buffer) =>
    t
      .http()
      .post('/upload')
      .auth(account.token, { type: 'bearer' })
      .attach('file', file, {
        filename: 'curriculo.pdf',
        contentType: 'application/pdf',
      });

  const waitFor = async (id: string, status: string) => {
    for (let i = 0; i < 100; i++) {
      const { body } = await t
        .http()
        .get(`/analysis/${id}`)
        .auth(account.token, { type: 'bearer' });
      if (body.status === status) return body;
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    throw new Error(`A análise ${id} não chegou a ${status}`);
  };

  it('do PDF ao resultado, sem mandar nome e contatos para a IA', async () => {
    const { body } = await send(example).expect(201);
    const analysis = await waitFor(body.id, 'COMPLETED');

    expect(analysis).toMatchObject({ atsScore: 65, estimatedLevel: 'PLENO' });
    const prompt = analyze.mock.calls[0][0];
    expect(prompt).toContain('Rota Clara Sistemas\tmar. 2023 – atual');
    expect(prompt).toContain('[nome oculto]');
    expect(prompt).not.toMatch(/marina|90000-0000/i);
  });

  it('PDF sem texto recebe 422 e não cria análise nem chama a IA', async () => {
    const { body } = await send(buildPdf([['Só isto']])).expect(422);

    expect(body.message).toContain('parece escaneado');
    expect(
      await t.prisma.analysis.count({ where: { userId: account.id } }),
    ).toBe(0);
    expect(analyze).not.toHaveBeenCalled();
  });
});
