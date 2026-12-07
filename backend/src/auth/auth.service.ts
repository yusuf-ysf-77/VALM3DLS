import * as crypto from 'crypto';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { UserRole } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { GoogleLoginDto, LoginDto, RegisterDto } from './dto/auth.dto';
import { AuthenticatedUser } from './jwt.strategy';

interface GoogleTokenInfoResponse {
  aud?: string;
  email?: string;
  email_verified?: string | boolean;
  name?: string;
  sub?: string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  getMaxHistoryPerUser(): number {
    const parsed = Number(this.configService.get<string>('MAX_HISTORY_PER_USER') || 10);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : 10;
  }

  getAuthConfig() {
    const googleClientId = (this.configService.get<string>('GOOGLE_CLIENT_ID') || '').trim();
    return {
      googleEnabled: Boolean(googleClientId),
      googleClientId: googleClientId || null,
      maxHistoryPerUser: this.getMaxHistoryPerUser(),
    };
  }

  async getMe(user: AuthenticatedUser) {
    const historyLimit = this.getMaxHistoryPerUser();
    const historyCount = await this.prisma.validationSession.count({
      where: { userId: user.id },
    });

    return {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
      historyCount,
      historyLimit,
    };
  }

  async login(dto: LoginDto) {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (!user) {
      throw new UnauthorizedException('Email atau kata sandi salah.');
    }

    const passwordValid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!passwordValid) {
      throw new UnauthorizedException('Email atau kata sandi salah.');
    }

    const accessToken = await this.jwtService.signAsync({
      sub: user.id,
      email: user.email,
      role: user.role,
    });

    return {
      accessToken,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    };
  }

  async register(dto: RegisterDto) {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
    });
    if (existing) {
      throw new ConflictException('Email sudah terdaftar pada sistem VALMEDLS.');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const created = await this.prisma.user.create({
      data: {
        name: dto.name.trim(),
        email: normalizedEmail,
        passwordHash,
        role: UserRole.USER,
      },
    });

    const accessToken = await this.jwtService.signAsync({
      sub: created.id,
      email: created.email,
      role: created.role,
    });

    return {
      accessToken,
      user: {
        id: created.id,
        name: created.name,
        email: created.email,
        role: created.role,
      },
    };
  }

  async loginWithGoogle(dto: GoogleLoginDto) {
    const googleClientId = (this.configService.get<string>('GOOGLE_CLIENT_ID') || '').trim();
    if (!googleClientId) {
      throw new ServiceUnavailableException({
        statusCode: 503,
        code: 'GOOGLE_AUTH_NOT_CONFIGURED',
        error: 'Service Unavailable',
        message:
          'Autentikasi Google belum diaktifkan (GOOGLE_CLIENT_ID pada backend/.env masih kosong). Gunakan login Email & Kata Sandi.',
      });
    }

    const rawToken = (dto.credential || dto.idToken || '').trim();
    if (!rawToken) {
      throw new BadRequestException('Token kredensial Google wajib disertakan.');
    }

    let tokenInfo: GoogleTokenInfoResponse;
    try {
      const response = await fetch(
        `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(rawToken)}`,
      );
      if (!response.ok) {
        throw new UnauthorizedException('Token Google tidak valid atau telah kedaluwarsa.');
      }
      tokenInfo = (await response.json()) as GoogleTokenInfoResponse;
    } catch (err) {
      if (err instanceof UnauthorizedException) throw err;
      throw new UnauthorizedException('Gagal memverifikasi token Google ke server autentikasi.');
    }

    const isVerified =
      tokenInfo.email_verified === true || tokenInfo.email_verified === 'true';

    if (tokenInfo.aud !== googleClientId || !tokenInfo.email || !isVerified) {
      throw new UnauthorizedException(
        'Token Google tidak cocok dengan GOOGLE_CLIENT_ID atau email belum terverifikasi.',
      );
    }

    const normalizedEmail = tokenInfo.email.trim().toLowerCase();
    const displayName = (tokenInfo.name || normalizedEmail.split('@')[0] || 'Pengguna Google')
      .trim()
      .slice(0, 100);

    const existing = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    const user = existing
      ? existing
      : await this.prisma.user.create({
          data: {
            name: displayName,
            email: normalizedEmail,
            passwordHash: await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10),
            role: UserRole.USER,
          },
        });

    const accessToken = await this.jwtService.signAsync({
      sub: user.id,
      email: user.email,
      role: user.role,
    });

    return {
      accessToken,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    };
  }
}
