import { Test, TestingModule } from '@nestjs/testing';
import { AuthService } from './auth.service';
import { PrismaService } from '../prisma/prisma.service';
import { ConflictException, UnauthorizedException } from '@nestjs/common';
import * as bcryptjs from 'bcryptjs';
import { SessionService } from './session.service';

describe('AuthService', () => {
  let service: AuthService;
  let prismaService: any;

  beforeEach(async () => {
    const mockPrismaService = {
      user: {
        findUnique: jest.fn(),
        create: jest.fn(),
      },
    };

    const sessions = {
      open: jest.fn().mockResolvedValue({
        accessToken: 'acesso',
        refreshToken: 'renovação',
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
        {
          provide: SessionService,
          useValue: sessions,
        },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    prismaService = module.get(PrismaService);
  });

  it('deve estar definido', () => {
    expect(service).toBeDefined();
  });

  describe('register', () => {
    it('deve registrar um novo usuário', async () => {
      const dto = { name: 'Test', email: 'test@example.com', password: 'pass' };
      prismaService.user.findUnique.mockResolvedValue(null);
      jest.spyOn(bcryptjs, 'hash').mockImplementation(async () => 'hashed');
      prismaService.user.create.mockResolvedValue({
        id: '1',
        name: 'Test',
        email: 'test@example.com',
        createdAt: new Date(),
      });

      const result = await service.register(dto);

      expect(result).toHaveProperty('user');
      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('refreshToken');
    });

    it('deve lançar ConflictException se email em uso', async () => {
      const dto = { name: 'Test', email: 'test@example.com', password: 'pass' };
      prismaService.user.findUnique.mockResolvedValue({ id: '1' } as any);

      await expect(service.register(dto)).rejects.toThrow(ConflictException);
    });
  });

  describe('login', () => {
    it('deve fazer login do usuário', async () => {
      const dto = { email: 'test@example.com', password: 'pass' };
      const user = {
        id: '1',
        name: 'Test',
        email: 'test@example.com',
        password: 'hashed',
        createdAt: new Date(),
      };
      prismaService.user.findUnique.mockResolvedValue(user);
      jest.spyOn(bcryptjs, 'compare').mockImplementation(async () => true);

      const result = await service.login(dto);

      expect(result).toHaveProperty('user');
      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('refreshToken');
    });

    it('deve lançar UnauthorizedException para credenciais inválidas', async () => {
      const dto = { email: 'test@example.com', password: 'pass' };
      prismaService.user.findUnique.mockResolvedValue(null);

      await expect(service.login(dto)).rejects.toThrow(UnauthorizedException);
    });
  });
});
