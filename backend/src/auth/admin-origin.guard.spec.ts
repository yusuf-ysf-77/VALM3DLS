import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AdminOriginGuard } from './admin-origin.guard';

function makeContext(headers: Record<string, string | undefined>): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => ({ headers }),
    }),
  } as unknown as ExecutionContext;
}

describe('AdminOriginGuard', () => {
  let guard: AdminOriginGuard;

  beforeEach(() => {
    const configService = {
      get: jest.fn((key: string) => {
        if (key === 'ADMIN_ORIGIN') return 'http://localhost:3001';
        return undefined;
      }),
    } as unknown as ConfigService;
    guard = new AdminOriginGuard(configService);
  });

  it('mengizinkan request dengan Origin http://localhost:3001 dan http://127.0.0.1:3001', () => {
    expect(guard.canActivate(makeContext({ origin: 'http://localhost:3001' }))).toBe(true);
    expect(guard.canActivate(makeContext({ origin: 'http://127.0.0.1:3001' }))).toBe(true);
  });

  it('mengizinkan fallback Referer yang berasal dari http://localhost:3001/*', () => {
    expect(
      guard.canActivate(makeContext({ referer: 'http://localhost:3001/rules' })),
    ).toBe(true);
  });

  it('menolak Origin http://localhost:3000 (Web User) dengan HTTP 403 Forbidden', () => {
    expect(() =>
      guard.canActivate(makeContext({ origin: 'http://localhost:3000' })),
    ).toThrow(ForbiddenException);
  });

  it('menolak origin asing dan request tanpa Origin/Referer dengan HTTP 403 Forbidden', () => {
    expect(() =>
      guard.canActivate(makeContext({ origin: 'https://evil.example.com' })),
    ).toThrow(ForbiddenException);
    expect(() => guard.canActivate(makeContext({}))).toThrow(ForbiddenException);
  });
});
