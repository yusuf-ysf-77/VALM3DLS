import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

function normalizeOrigin(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    return `${parsed.protocol}//${parsed.host}`.toLowerCase();
  } catch {
    return trimmed.replace(/\/+$/, '').toLowerCase();
  }
}

function buildAllowedAdminOrigins(configured: string): Set<string> {
  const allowed = new Set<string>();
  const parts = configured
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);

  for (const part of parts) {
    const norm = normalizeOrigin(part);
    if (!norm) continue;
    allowed.add(norm);
    try {
      const url = new URL(norm);
      if (url.hostname === 'localhost') {
        allowed.add(`${url.protocol}//127.0.0.1${url.port ? `:${url.port}` : ''}`.toLowerCase());
      } else if (url.hostname === '127.0.0.1') {
        allowed.add(`${url.protocol}//localhost${url.port ? `:${url.port}` : ''}`.toLowerCase());
      }
    } catch {
      // ignore invalid URL syntax
    }
  }

  return allowed;
}

@Injectable()
export class AdminOriginGuard implements CanActivate {
  constructor(private readonly configService: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<{
      headers?: Record<string, string | string[] | undefined>;
    }>();

    const configuredAdminOrigin =
      this.configService.get<string>('ADMIN_ORIGIN') || 'http://localhost:3001';
    const allowedOrigins = buildAllowedAdminOrigins(configuredAdminOrigin);

    const originHeader = request.headers?.['origin'];
    const refererHeader = request.headers?.['referer'];

    const rawOrigin = Array.isArray(originHeader) ? originHeader[0] : originHeader;
    const rawReferer = Array.isArray(refererHeader) ? refererHeader[0] : refererHeader;

    const candidateOrigin = normalizeOrigin(rawOrigin) || normalizeOrigin(rawReferer);

    if (!candidateOrigin || !allowedOrigins.has(candidateOrigin)) {
      throw new ForbiddenException(
        `Akses ditolak: operasi manajemen aturan & profil hanya diizinkan dari Web Admin (${configuredAdminOrigin}).`,
      );
    }

    return true;
  }
}
