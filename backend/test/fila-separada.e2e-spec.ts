import { getQueueToken } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { geminiAnswer } from './gemini-falso';
import { createAccount, sendResume, startApp, TestApp, until } from './helpers';
import { buildPdf } from './pdf';

describe('API sem worker (e2e)', () => {
  const generate = jest.fn().mockResolvedValue(geminiAnswer());
  let api: TestApp;
  let worker: TestApp;

  beforeAll(async () => {
    process.env.PROCESS_QUEUE = 'false';
    api = await startApp({ generate });
  });
  afterAll(async () => {
    delete process.env.PROCESS_QUEUE;
    await api.close();
    await worker?.close();
  });

  it('só recebe com PROCESS_QUEUE=false, e outro processo analisa', async () => {
    const account = await createAccount(api);
    const file = buildPdf([
      Array(5).fill('Atendi clientes na loja do bairro.'),
    ]);
    const { body } = await sendResume(api, account, file).expect(201);
    const status = async () =>
      (await api.prisma.analysis.findUnique({ where: { id: body.id } })).status;

    await new Promise((resolve) => setTimeout(resolve, 500));
    expect(await status()).toBe('PENDING');
    const queue = api.app.get<Queue>(getQueueToken('analysis'));
    expect(await queue.getPrioritizedCount()).toBe(1);

    delete process.env.PROCESS_QUEUE;
    worker = await startApp({ generate }, { keepData: true });
    await until(async () => (await status()) === 'COMPLETED');
  });
});
