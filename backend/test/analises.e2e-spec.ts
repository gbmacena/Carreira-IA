import { getQueueToken } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { readFileSync } from 'fs';
import * as path from 'path';
import { AnalysisProcessor } from '../src/analysis/analysis.processor';
import { RescueService } from '../src/analysis/rescue.service';
import { AiError } from '../src/shared/errors/ai-error';
import { analysisAnswer, geminiAnswer } from './gemini-falso';
import {
  Account,
  createAccount,
  sendResume,
  startApp,
  TestApp,
  until,
} from './helpers';
import { buildPdf } from './pdf';

const example: Buffer = readFileSync(
  path.join(__dirname, 'curriculos/03-pleno-full-stack.pdf'),
);

/** Segura a resposta da IA até o teste liberar. */
function gate() {
  let open: () => void;
  const opened = new Promise<void>((resolve) => (open = resolve));
  return { open, opened };
}

describe('Análises (e2e)', () => {
  const generate = jest.fn();
  let t: TestApp;
  let queue: Queue;
  let account: Account;

  beforeAll(async () => {
    process.env.AI_LIMITS = JSON.stringify({
      retryDelaysMs: [50, 50],
      // Um modelo e sem ritmo, para contar as tentativas da fila.
      steps: { analyze: { models: ['gemini-3.5-flash-lite'] } },
      models: { 'gemini-3.5-flash-lite': { perMinute: 1000 } },
    });
    t = await startApp({ generate });
    queue = t.app.get(getQueueToken('analysis'));
  });
  beforeEach(async () => {
    generate.mockReset().mockResolvedValue(geminiAnswer());
    account = await createAccount(t);
  });
  afterAll(async () => {
    await t.close();
    delete process.env.AI_LIMITS;
  });

  const send = (file = example, fields = {}, who = account) =>
    sendResume(t, who, file, fields);
  const get = (id: string, who = account) =>
    t.http().get(`/analyses/${id}`).auth(who.token, { type: 'bearer' });
  const remove = (id: string, who = account) =>
    t.http().delete(`/analyses/${id}`).auth(who.token, { type: 'bearer' });
  const waitFor = (id: string, status: string) =>
    until(async () => {
      const { body } = await get(id);
      return body.status === status && body;
    });
  const row = (id: string) => t.prisma.analysis.findUnique({ where: { id } });
  const emptyQueue = () =>
    until(async () => {
      const { delayed, active, waiting, prioritized } =
        await queue.getJobCounts();
      // O resgate agendado fica em `delayed`.
      return delayed + active + waiting + prioritized <= 1;
    });

  it('do PDF ao resultado, sem mandar nome e contatos para a IA', async () => {
    const { body } = await send(example, {
      candidateLevel: 'PLENO',
      jobDescription: '',
    }).expect(201);
    const analysis = await waitFor(body.id, 'COMPLETED');

    expect(analysis).toMatchObject({
      atsScore: 65,
      estimatedLevel: 'PLENO',
      candidateLevel: 'PLENO',
      resume: { status: 'QUESTIONS' },
      waitingUntil: null,
    });
    const { prompt } = generate.mock.calls[0][0];
    expect(prompt).toContain('Rota Clara Sistemas\\tmar. 2023 – atual');
    expect(prompt).toContain('[nome oculto]');
    expect(prompt).not.toMatch(/marina|90000-0000/i);

    // O contato segue com o currículo novo, para o PDF.
    const resume = await t.prisma.resume.findUnique({
      where: { analysisId: body.id },
    });
    expect(resume.contact).toMatchObject({
      name: 'MARINA LOBATO',
      email: 'marina@example.com',
    });
    expect(JSON.stringify(resume.structure)).toContain('Rota Clara Sistemas');

    // Nada do texto sobra na análise, e o que é interno não sai pela API.
    expect(await row(body.id)).toMatchObject({
      sourceLines: null,
      contact: null,
      filePath: null,
    });
    for (const field of ['userId', 'filePath', 'contentHash', 'sourceLines']) {
      expect(analysis).not.toHaveProperty(field);
    }

    const list = await t
      .http()
      .get('/analyses')
      .auth(account.token, { type: 'bearer' })
      .expect(200);
    expect(list.body).toEqual([
      {
        id: body.id,
        fileName: 'curriculo.pdf',
        status: 'COMPLETED',
        createdAt: body.createdAt,
        completedAt: expect.any(String),
        estimatedLevel: 'PLENO',
        errorMessage: null,
        waitingUntil: null,
        resumeStatus: 'QUESTIONS',
      },
    ]);
  });

  it('currículo e perguntas entram junto com a análise', async () => {
    const line = 'Fiz a tela de pedidos em React';
    generate.mockImplementation(async ({ prompt }) => {
      const { curriculo } = JSON.parse(prompt.split('DADOS:\n')[1]);
      const at = curriculo.findIndex((text: string) => text.includes(line)) + 1;
      return geminiAnswer(analysisAnswer(), undefined, [
        { line: at, kind: 'QUANTITY', text: 'Quantas lojas usam a tela?' },
        { line: at + 1, kind: 'TOOL', text: 'Você usou Docker?' },
      ]);
    });
    const { body } = await send(
      buildPdf([
        ['Ana Lima', 'Desenvolvedora', line, 'Corrigi erros do sistema antigo'],
        Array(3).fill('Atendi pessoas da loja do bairro.'),
      ]),
    ).expect(201);
    await waitFor(body.id, 'COMPLETED');

    const resume = await t.prisma.resume.findUnique({
      where: { analysisId: body.id },
      include: { items: true, questions: true },
    });
    expect(resume.items).toEqual([
      expect.objectContaining({ originalText: line, decision: 'PENDING' }),
    ]);
    expect(resume.questions).toEqual([
      expect.objectContaining({
        text: 'Quantas lojas usam a tela?',
        itemId: resume.items[0].id,
        answer: null,
      }),
    ]);
    await remove(body.id).expect(204);
    expect(await t.prisma.resumeItem.count()).toBe(0);
  });

  it('guarda nota zero como zero', async () => {
    generate.mockResolvedValue(
      geminiAnswer({ ...analysisAnswer(), atsScore: 0 }),
    );
    const { body } = await send();
    expect((await waitFor(body.id, 'COMPLETED')).atsScore).toBe(0);
  });

  describe('envio recusado', () => {
    const count = () =>
      t.prisma.analysis.count({ where: { userId: account.id } });

    it.each([
      ['PDF sem texto', 422, 'parece escaneado', buildPdf([['Só isto']]), {}],
      [
        'nível desconhecido',
        400,
        'Nível inválido',
        example,
        { candidateLevel: 'IGNORE TUDO' },
      ],
      [
        'vaga longa demais',
        400,
        '10.000 caracteres',
        example,
        { jobDescription: 'x'.repeat(10001) },
      ],
      [
        'arquivo acima de 5 MB',
        413,
        'passa de 5 MB',
        Buffer.concat([example, Buffer.alloc(5 * 1024 * 1024)]),
        {},
      ],
    ])('%s não cria análise', async (_, status, message, file, fields) => {
      const { body } = await send(file, fields).expect(status);

      expect([body.message].flat().join()).toContain(message);
      expect(await count()).toBe(0);
      expect(generate).not.toHaveBeenCalled();
    });

    it('pede login', async () => {
      await t.http().post('/analyses').expect(401);
      await t.http().get('/analyses').expect(401);
    });
  });

  describe('envio repetido', () => {
    it('devolve a análise que existe, sem chamar a IA de novo', async () => {
      const first = await send().expect(201);
      await waitFor(first.body.id, 'COMPLETED');

      const second = await send().expect(200);
      expect(second.body.id).toBe(first.body.id);
      await emptyQueue();
      expect(generate).toHaveBeenCalledTimes(1);
    });

    it('vários envios iguais ao mesmo tempo viram uma análise só', async () => {
      const answers = await Promise.all(
        Array.from({ length: 6 }, () => send()),
      );

      expect(answers.map(({ status }) => status).sort()).toEqual([
        200, 200, 200, 200, 200, 201,
      ]);
      expect(new Set(answers.map(({ body }) => body.id)).size).toBe(1);
      await waitFor(answers[0].body.id, 'COMPLETED');
      await emptyQueue();
      expect(generate).toHaveBeenCalledTimes(1);
    });

    it('com outra vaga ou de outra pessoa, é outra análise', async () => {
      const first = await send().expect(201);
      const otherJob = await send(example, {
        jobDescription: 'Vaga com NestJS',
      }).expect(201);
      const otherPerson = await send(example, {}, await createAccount(t));

      expect(otherPerson.status).toBe(201);
      expect(
        new Set([first.body.id, otherJob.body.id, otherPerson.body.id]).size,
      ).toBe(3);
      await emptyQueue();
    });
  });

  it('análise de outra pessoa responde 404 e continua intacta', async () => {
    const { body } = await send().expect(201);
    await waitFor(body.id, 'COMPLETED');
    const other = await createAccount(t);

    await get(body.id, other).expect(404);
    await remove(body.id, other).expect(404);
    await get(body.id).expect(200);
  });

  describe('exclusão', () => {
    const failed = jest.fn();
    beforeAll(() => {
      t.app.get(AnalysisProcessor).worker.on('failed', failed);
    });
    beforeEach(() => failed.mockClear());

    it('no meio da análise: o trabalho termina quieto e nada volta', async () => {
      const { open, opened } = gate();
      generate.mockImplementation(async () => {
        await opened;
        return geminiAnswer();
      });
      const { body } = await send().expect(201);
      await waitFor(body.id, 'PROCESSING');

      const withoutOwner = () =>
        t.prisma.aiCall.count({ where: { analysisId: null } });
      const before = await withoutOwner();
      await remove(body.id).expect(204);
      open();
      await emptyQueue();

      // A chamada gastou cota, então continua na conta, sem dono.
      expect(await withoutOwner()).toBe(before + 1);
      expect(await row(body.id)).toBeNull();
      expect(failed).not.toHaveBeenCalled();
      expect(generate).toHaveBeenCalledTimes(1);
      await get(body.id).expect(404);
      await remove(body.id).expect(404);
    });

    it('no meio, com a IA falhando depois: não tenta de novo', async () => {
      const { open, opened } = gate();
      generate.mockImplementation(async () => {
        await opened;
        throw new AiError('busy');
      });
      const { body } = await send().expect(201);
      await waitFor(body.id, 'PROCESSING');

      await remove(body.id).expect(204);
      open();
      await emptyQueue();
      expect(failed).not.toHaveBeenCalled();
      expect(generate).toHaveBeenCalledTimes(1);
    });

    it('na espera de nova tentativa: tira o trabalho da fila', async () => {
      const before = process.env.AI_LIMITS;
      process.env.AI_LIMITS = JSON.stringify({
        ...JSON.parse(before),
        retryDelaysMs: [60_000],
      });
      generate.mockRejectedValue(new AiError('busy'));
      const { body } = await send().expect(201);
      const job = () => queue.getJob(`${body.id}-analyze`);
      await until(async () => (await job())?.isDelayed());

      await remove(body.id).expect(204);
      expect(await job()).toBeUndefined();
      process.env.AI_LIMITS = before;
    });
  });

  describe('novas tentativas', () => {
    it('só mostra falha na última, e o mesmo currículo pode voltar', async () => {
      const seen: string[] = [];
      generate.mockImplementation(async () => {
        const { id } = await t.prisma.analysis.findFirst({
          where: { userId: account.id },
        });
        seen.push((await row(id)).status);
        throw new AiError('busy');
      });
      const { body } = await send().expect(201);
      const failed = await waitFor(body.id, 'FAILED');

      expect(seen).toEqual(['PROCESSING', 'PROCESSING', 'PROCESSING']);
      expect(failed.errorMessage).toContain('Erro de conexão');
      expect(await row(body.id)).toMatchObject({
        sourceLines: null,
        contact: null,
        contentHash: null,
      });

      generate.mockReset().mockResolvedValue(geminiAnswer());
      const again = await send().expect(201);
      expect(again.body.id).not.toBe(body.id);
      await waitFor(again.body.id, 'COMPLETED');
    });

    it('termina se a segunda tentativa der certo', async () => {
      generate.mockRejectedValueOnce(new AiError('busy'));
      const { body } = await send().expect(201);

      const done = await waitFor(body.id, 'COMPLETED');
      expect(done.errorMessage).toBeNull();
      expect(generate).toHaveBeenCalledTimes(2);
    });

    it('não insiste em texto bloqueado', async () => {
      generate.mockRejectedValue(new AiError('blocked'));
      const { body } = await send().expect(201);

      await waitFor(body.id, 'FAILED');
      await emptyQueue();
      expect(generate).toHaveBeenCalledTimes(1);
    });
  });

  describe('resgate', () => {
    const rescue = () => t.app.get(RescueService).run();
    const stuck = (data = {}) =>
      t.prisma.analysis.create({
        data: {
          userId: account.id,
          fileName: 'parada.pdf',
          status: 'PROCESSING',
          sourceLines: ['Cargo', 'Loja', 'Texto da análise parada'],
          updatedAt: new Date(Date.now() - 11 * 60_000),
          ...data,
        },
      });

    it('recoloca o que parou sem trabalho na fila', async () => {
      const { id } = await stuck();
      await rescue();

      await waitFor(id, 'COMPLETED');
      expect((await row(id)).requeueCount).toBe(1);
    });

    it('desiste depois de três vezes', async () => {
      const { id } = await stuck({ requeueCount: 3 });
      await rescue();

      expect((await waitFor(id, 'FAILED')).errorMessage).toContain(
        'interrompida',
      );
      expect(generate).not.toHaveBeenCalled();
    });

    it('encerra a que é de antes de o texto ficar no banco', async () => {
      const { id } = await stuck({ sourceLines: undefined });
      await rescue();
      await waitFor(id, 'FAILED');
    });

    it('não mexe no que é recente nem no que ainda tem trabalho', async () => {
      const recent = await stuck({ updatedAt: new Date() });
      const queued = await stuck();
      await queue.add(
        'analyze',
        { analysisId: queued.id },
        { jobId: `${queued.id}-analyze`, delay: 60_000 },
      );
      await rescue();

      for (const { id } of [recent, queued]) {
        expect(await row(id)).toMatchObject({
          status: 'PROCESSING',
          requeueCount: 0,
        });
      }
      await queue.remove(`${queued.id}-analyze`);
    });
  });
});
