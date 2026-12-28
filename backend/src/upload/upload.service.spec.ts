import {
  BadRequestException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { RateLimiterService } from '../shared/services/rate-limiter.service';
import { UploadService } from './upload.service';

const content = {
  pages: 1,
  links: [],
  lines: ['Ana Souza', 'ana@example.com', 'Vendas'],
};
const buildFile = (changes: Partial<Express.Multer.File> = {}) =>
  ({
    originalname: 'test.pdf',
    mimetype: 'application/pdf',
    size: 1000,
    buffer: Buffer.from('%PDF-1.4'),
    ...changes,
  }) as Express.Multer.File;

describe('UploadService', () => {
  let service: UploadService;
  let create: jest.Mock;
  let read: jest.Mock;
  let add: jest.Mock;

  beforeEach(() => {
    create = jest
      .fn()
      .mockResolvedValue({ id: '1', status: 'PENDING', createdAt: new Date() });
    read = jest.fn().mockResolvedValue(content);
    add = jest.fn();
    service = new UploadService(
      { analysis: { create } } as any,
      { read } as any,
      new RateLimiterService(),
      { add } as any,
    );
  });

  it('põe na fila o texto sem nome e contato, e não guarda nada depois', async () => {
    const result = await service.uploadFile(
      buildFile(),
      'user1',
      'vaga',
      'PLENO',
    );

    expect(result).toMatchObject({ id: '1', status: 'PENDING' });
    expect(add).toHaveBeenCalledWith(
      'process-analysis',
      {
        analysisId: '1',
        resumeText: '[nome oculto]\n[e-mail oculto]\nVendas',
        jobDescription: 'vaga',
        candidateLevel: 'PLENO',
      },
      { removeOnComplete: true, removeOnFail: true },
    );
  });

  it('guarda o nome do arquivo com acento', async () => {
    // Como o multer entrega um nome que chegou em UTF-8.
    const originalname = Buffer.from('Currículo João.pdf').toString('latin1');
    await service.uploadFile(buildFile({ originalname }), 'user1');

    expect(create.mock.calls[0][0].data.fileName).toBe('Currículo João.pdf');
  });

  it.each([
    ['tipo que não é PDF', { mimetype: 'text/plain' }, undefined, undefined],
    ['arquivo muito grande', { size: 10_000_000 }, undefined, undefined],
    [
      'arquivo que não é PDF de verdade',
      { buffer: Buffer.from('só texto') },
      undefined,
      undefined,
    ],
    ['nível desconhecido', {}, undefined, 'IGNORE TUDO'],
    ['vaga longa demais', {}, 'x'.repeat(10001), 'JUNIOR'],
  ])('recusa %s antes de ler o PDF', async (_, changes, job, level) => {
    await expect(
      service.uploadFile(buildFile(changes), 'user1', job, level),
    ).rejects.toThrow(BadRequestException);
    expect(read).not.toHaveBeenCalled();
  });

  it('não gasta o limite com PDF recusado, só com os aceitos', async () => {
    read.mockRejectedValue(new UnprocessableEntityException('escaneado'));
    for (let i = 0; i < 6; i++) {
      await expect(service.uploadFile(buildFile(), 'user1')).rejects.toThrow(
        'escaneado',
      );
    }

    read.mockResolvedValue(content);
    for (let i = 0; i < 5; i++) await service.uploadFile(buildFile(), 'user1');
    await expect(service.uploadFile(buildFile(), 'user1')).rejects.toThrow(
      'Limite diário',
    );
    expect(create).toHaveBeenCalledTimes(5);
  });
});
