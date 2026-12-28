import { AppLogger } from '../src/shared/utils/log-context.util';
import { Logger } from '../src/shared/utils/logger.util';
import { geminiAnswer } from './gemini-falso';
import { createAccount, sendResume, startApp, TestApp, until } from './helpers';
import { buildPdf } from './pdf';

describe('Registro (e2e)', () => {
  const lines: string[] = [];
  const generate = jest.fn().mockResolvedValue(geminiAnswer());
  let t: TestApp;

  const capture = (text: string | Uint8Array) => {
    lines.push(String(text));
    return true;
  };

  beforeAll(async () => {
    t = await startApp({ generate }, { logger: new AppLogger() });
  });
  beforeEach(() => {
    lines.length = 0;
    jest.spyOn(process.stdout, 'write').mockImplementation(capture);
    jest.spyOn(process.stderr, 'write').mockImplementation(capture);
  });
  afterEach(() => jest.restoreAllMocks());
  afterAll(() => t.close());

  it('conta, login e senha errada: sem e-mail, com o id do pedido', async () => {
    const email = 'lia.prado@teste.local';
    const password = 'senha-de-teste';
    const post = (path: string, body: object) => t.http().post(path).send(body);
    const answers = [
      await post('/auth/register', { name: 'Lia Prado', email, password }),
      await post('/auth/login', { email, password }),
      await post('/auth/login', { email, password: 'outra-senha' }),
    ];
    expect(answers.map(({ status }) => status)).toEqual([201, 200, 401]);

    const log = lines.join('');
    expect(log).not.toMatch(/lia.?prado|teste\.local|outra-senha/i);
    for (const { headers } of answers) {
      expect(log).toContain(`[${headers['x-request-id']}]`);
    }
  });

  it('erro do banco não leva os dados da consulta', async () => {
    const error = await t.prisma.user
      .create({ data: { email: 'lia.prado@teste.local' } as any })
      .catch((err) => err);
    Logger.error('Teste', 'Não gravou', error);
    expect(lines.join('')).toContain('Argument `name` is missing');
    expect(lines.join('')).not.toContain('lia.prado');
  });

  it('envio recusado mantém o id depois de receber o arquivo', async () => {
    const account = await createAccount(t);
    const { headers } = await sendResume(
      t,
      account,
      Buffer.from('%PDF-1.4 quebrado'),
    ).expect(400);
    const line = lines.find((text) => text.includes('PDF não lido'));
    expect(line).toContain(`[${headers['x-request-id']}]`);
    expect(lines.join('')).not.toContain('curriculo.pdf');
  });

  it('o trabalho da fila registra com o próprio id', async () => {
    const account = await createAccount(t);
    const file = buildPdf([
      Array(5).fill('Atendi clientes na loja do bairro.'),
    ]);
    const { body } = await sendResume(t, account, file).expect(201);
    await until(async () =>
      lines.some((text) => text.includes(`[${body.id}-analyze]`)),
    );
  });
});
