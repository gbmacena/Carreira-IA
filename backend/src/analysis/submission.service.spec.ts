import {
  BadRequestException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { SubmissionService } from './submission.service';

const content = {
  pages: 1,
  links: [],
  lines: ['Ana Souza', 'ana@example.com', 'Vendas'],
};
const saved = { id: '1', status: 'PENDING', createdAt: new Date() };
const buildFile = (changes: Partial<Express.Multer.File> = {}) =>
  ({
    originalname: 'test.pdf',
    mimetype: 'application/pdf',
    size: 1000,
    buffer: Buffer.from('%PDF-1.4'),
    ...changes,
  }) as Express.Multer.File;

describe('SubmissionService', () => {
  const create = jest.fn();
  const findUnique = jest.fn();
  const deleteMany = jest.fn();
  const read = jest.fn();
  const add = jest.fn();
  const limits = { charge: jest.fn() };
  const service = new SubmissionService(
    { analysis: { create, findUnique, deleteMany } } as any,
    { read } as any,
    limits as any,
    { add } as any,
  );
  const submit = (file = buildFile(), fields = {}) =>
    service.submit('user1', file, fields);

  beforeEach(() => {
    jest.resetAllMocks();
    create.mockResolvedValue(saved);
    findUnique.mockResolvedValue(null);
    read.mockResolvedValue(content);
  });

  it('guarda o texto sem nome e contato, e os contatos à parte', async () => {
    await expect(submit()).resolves.toEqual({ analysis: saved, created: true });

    const { data } = create.mock.calls[0][0];
    expect(data.sourceLines).toEqual([
      '[nome oculto]',
      '[e-mail oculto]',
      'Vendas',
    ]);
    expect(data.contact).toMatchObject({
      name: 'Ana Souza',
      email: 'ana@example.com',
    });
    expect(add).toHaveBeenCalledWith('analyze', '1');
  });

  it('guarda o nome do arquivo com acento', async () => {
    // Como o multer entrega um nome que chegou em UTF-8.
    const originalname = Buffer.from('Currículo João.pdf').toString('latin1');
    await submit(buildFile({ originalname }));

    expect(create.mock.calls[0][0].data.fileName).toBe('Currículo João.pdf');
  });

  it.each([
    ['tipo que não é PDF', { mimetype: 'text/plain' }],
    ['arquivo que não é PDF', { buffer: Buffer.from('só texto') }],
  ])('recusa %s antes de ler', async (_, changes) => {
    await expect(submit(buildFile(changes))).rejects.toThrow(
      BadRequestException,
    );
    expect(read).not.toHaveBeenCalled();
  });

  it('não conta PDF recusado nem currículo repetido', async () => {
    read.mockRejectedValueOnce(new UnprocessableEntityException('escaneado'));
    await expect(submit()).rejects.toThrow('escaneado');

    findUnique.mockResolvedValueOnce(saved);
    await expect(submit()).resolves.toEqual({
      analysis: saved,
      created: false,
    });
    expect(limits.charge).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
  });

  it('muda a identificação quando muda a vaga ou o nível', async () => {
    await submit();
    await submit(buildFile(), { jobDescription: 'Vaga' });
    await submit(buildFile(), { candidateLevel: 'PLENO' });

    const hashes = create.mock.calls.map(([{ data }]) => data.contentHash);
    expect(new Set(hashes).size).toBe(3);
  });

  it('não cobra se o banco falhar', async () => {
    create.mockRejectedValueOnce(new Error('banco fora'));

    await expect(submit()).rejects.toThrow('banco fora');
    expect(limits.charge).not.toHaveBeenCalled();
  });

  it('sem limite, não deixa análise para trás', async () => {
    limits.charge.mockRejectedValueOnce(new Error('acabou'));

    await expect(submit()).rejects.toThrow('acabou');
    expect(deleteMany).toHaveBeenCalledWith({ where: { id: '1' } });
    expect(add).not.toHaveBeenCalled();
  });

  it('aceita o envio mesmo se só a fila falhar', async () => {
    add.mockRejectedValueOnce(new Error('fila fora'));

    await expect(submit()).resolves.toMatchObject({ created: true });
  });
});
