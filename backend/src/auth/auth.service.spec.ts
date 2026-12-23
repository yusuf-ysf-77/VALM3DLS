import { ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';
import { AuthService } from './auth.service';

describe('AuthService — Google OAuth Fallback & Config', () => {
  function buildService(googleClientId: string) {
    const prisma = {
      user: { findUnique: jest.fn(), create: jest.fn() },
      validationSession: { count: jest.fn().mockResolvedValue(3) },
    } as unknown as PrismaService;
    const jwt = {
      signAsync: jest.fn().mockResolvedValue('mock.jwt.token'),
    } as unknown as JwtService;
    const config = {
      get: jest.fn((key: string) => {
        if (key === 'GOOGLE_CLIENT_ID') return googleClientId;
        if (key === 'MAX_HISTORY_PER_USER') return '50';
        return undefined;
      }),
    } as unknown as ConfigService;

    return new AuthService(prisma, jwt, config);
  }

  it('mengembalikan googleEnabled: false dan maxHistoryPerUser: 50 saat GOOGLE_CLIENT_ID kosong', () => {
    const service = buildService('');
    expect(service.getAuthConfig()).toEqual({
      googleEnabled: false,
      googleClientId: null,
      maxHistoryPerUser: 50,
    });
  });

  it('melempar HTTP 503 GOOGLE_AUTH_NOT_CONFIGURED secara aman saat loginWithGoogle dipanggil tanpa GOOGLE_CLIENT_ID', async () => {
    const service = buildService('');
    await expect(
      service.loginWithGoogle({ credential: 'dummy-token' }),
    ).rejects.toThrow(ServiceUnavailableException);

    try {
      await service.loginWithGoogle({ credential: 'dummy-token' });
    } catch (err) {
      expect(err).toBeInstanceOf(ServiceUnavailableException);
      const body = (err as ServiceUnavailableException).getResponse() as Record<string, unknown>;
      expect(body.code).toBe('GOOGLE_AUTH_NOT_CONFIGURED');
    }
  });

  it('mengembalikan historyCount dan historyLimit pada getMe', async () => {
    const service = buildService('');
    const result = await service.getMe({
      id: '11111111-1111-4111-8111-111111111111',
      userId: '11111111-1111-4111-8111-111111111111',
      name: 'User Demo',
      email: 'creator@valmedls.local',
      role: 'USER',
    });

    expect(result).toEqual({
      user: {
        id: '11111111-1111-4111-8111-111111111111',
        name: 'User Demo',
        email: 'creator@valmedls.local',
        role: 'USER',
      },
      historyCount: 3,
      historyLimit: 50,
    });
  });
});
