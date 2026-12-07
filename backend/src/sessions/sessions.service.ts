import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma, SoftwareProfile, ValidationStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { isValidUuid, serializeSession } from '../common/serializers/api-serializers';
import { CreateSessionDto } from './dto/create-session.dto';

export interface FindSessionsQuery {
  profileCode?: string;
  status?: string;
  search?: string;
}

const SESSION_INCLUDE = {
  profile: true,
  defects: {
    include: {
      rule: {
        select: {
          id: true,
          ruleCode: true,
          name: true,
          tier: true,
          domain: true,
          visualMarker: true,
        },
      },
    },
  },
  traceLogs: {
    orderBy: { cycleStep: 'asc' as const },
    include: {
      rule: {
        select: {
          id: true,
          ruleCode: true,
          name: true,
          tier: true,
          domain: true,
        },
      },
    },
  },
};

@Injectable()
export class SessionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {}

  getMaxHistoryPerUser(): number {
    const parsed = Number(this.configService.get<string>('MAX_HISTORY_PER_USER') || 10);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : 10;
  }

  async create(dto: CreateSessionDto, userId: string) {
    if (!userId || !isValidUuid(userId)) {
      throw new BadRequestException('Identitas pengguna (JWT) tidak valid.');
    }

    const maxHistory = this.getMaxHistoryPerUser();

    // 1. Resolve SoftwareProfile via profileId (UUID) or profileCode
    let profile: SoftwareProfile | null = null;
    if (dto.profileId && isValidUuid(dto.profileId)) {
      profile = await this.prisma.softwareProfile.findUnique({
        where: { id: dto.profileId },
      });
    }
    if (!profile && dto.profileCode) {
      profile = await this.prisma.softwareProfile.findUnique({
        where: { code: dto.profileCode },
      });
    }
    if (!profile && dto.profileId && !isValidUuid(dto.profileId)) {
      profile = await this.prisma.softwareProfile.findUnique({
        where: { code: dto.profileId },
      });
    }
    if (!profile) {
      throw new BadRequestException(
        `Profil rute '${dto.profileCode || dto.profileId || '(kosong)'}' tidak ditemukan.`,
      );
    }

    // 2. Batch-resolve all ruleId / ruleCode references for defects and traceLogs
    const defectsInput = dto.defects || [];
    const traceLogsInput = dto.traceLogs || [];

    const neededIds = new Set<string>();
    const neededCodes = new Set<string>();

    const collectRuleRef = (item: { ruleId?: string; ruleCode?: string }) => {
      if (item.ruleId && isValidUuid(item.ruleId)) {
        neededIds.add(item.ruleId);
      } else if (item.ruleId && !item.ruleCode) {
        neededCodes.add(item.ruleId);
      }
      if (item.ruleCode) {
        neededCodes.add(item.ruleCode);
      }
    };

    defectsInput.forEach(collectRuleRef);
    traceLogsInput.forEach(collectRuleRef);

    const orClauses: Prisma.ValidationRuleWhereInput[] = [];
    if (neededIds.size > 0) orClauses.push({ id: { in: Array.from(neededIds) } });
    if (neededCodes.size > 0) orClauses.push({ ruleCode: { in: Array.from(neededCodes) } });

    const matchedRules =
      orClauses.length > 0
        ? await this.prisma.validationRule.findMany({
            where: { OR: orClauses },
            select: { id: true, ruleCode: true },
          })
        : [];

    const idSet = new Set(matchedRules.map((r) => r.id));
    const idByCode = new Map(matchedRules.map((r) => [r.ruleCode, r.id]));

    const resolveRuleUuid = (
      item: { ruleId?: string; ruleCode?: string },
      label: string,
    ): string => {
      if (item.ruleId && idSet.has(item.ruleId)) return item.ruleId;
      if (item.ruleCode && idByCode.has(item.ruleCode)) {
        return idByCode.get(item.ruleCode)!;
      }
      if (item.ruleId && idByCode.has(item.ruleId)) {
        return idByCode.get(item.ruleId)!;
      }
      throw new BadRequestException(
        `Referensi aturan tidak valid pada ${label}: ruleCode='${item.ruleCode || ''}', ruleId='${item.ruleId || ''}'.`,
      );
    };

    const defectRows = defectsInput.map((d, idx) => ({
      ruleId: resolveRuleUuid(d, `defects[${idx}]`),
      domain: d.domain,
      severity: d.severity,
      message: d.message,
      fixSteps: d.fixSteps || '',
      visualMarkerJson:
        d.visualMarkerJson !== undefined && d.visualMarkerJson !== null
          ? (d.visualMarkerJson as Prisma.InputJsonValue)
          : Prisma.JsonNull,
    }));

    const traceRows = traceLogsInput.map((t, idx) => ({
      ruleId: resolveRuleUuid(t, `traceLogs[${idx}]`),
      cycleStep: t.cycleStep,
      conflictSetJson: (t.conflictSetJson || []) as Prisma.InputJsonValue,
      salienceUsed: t.salienceUsed,
      specificityUsed: t.specificityUsed,
      derivedFact: String(t.derivedFact || '-').slice(0, 120),
      ...(t.executedAt && !Number.isNaN(Date.parse(t.executedAt))
        ? { executedAt: new Date(t.executedAt) }
        : {}),
    }));

    // 3. Atomic Prisma $transaction: save session + enforce rolling limit (max 10 newest per user)
    const txResult = await this.prisma.$transaction(async (tx) => {
      const session = await tx.validationSession.create({
        data: {
          userId,
          profileId: profile.id,
          fileName: dto.fileName.trim().slice(0, 255),
          fileFormat: dto.fileFormat,
          fileSizeMb: Number(dto.fileSizeMb.toFixed(2)),
          triangleCount: dto.triangleCount,
          fastMode: dto.fastMode,
          overallStatus: dto.overallStatus,
          processingMs: dto.processingMs,
          metricsJson: (dto.metricsJson ?? {}) as Prisma.InputJsonValue,
          defects: defectRows.length > 0 ? { create: defectRows } : undefined,
          traceLogs: traceRows.length > 0 ? { create: traceRows } : undefined,
        },
        include: SESSION_INCLUDE,
      });

      const userSessions = await tx.validationSession.findMany({
        where: { userId },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: { id: true },
      });

      let prunedOldestCount = 0;
      if (userSessions.length > maxHistory) {
        const idsToPrune = userSessions.slice(maxHistory).map((s) => s.id);
        const del = await tx.validationSession.deleteMany({
          where: {
            id: { in: idsToPrune },
            userId,
          },
        });
        prunedOldestCount = del.count;
      }

      const historyCount = Math.min(userSessions.length, maxHistory);
      return { session, historyCount, prunedOldestCount };
    });

    return {
      ...serializeSession(txResult.session),
      historyCount: txResult.historyCount,
      historyLimit: maxHistory,
      prunedOldestCount: txResult.prunedOldestCount,
    };
  }

  async findAll(query: FindSessionsQuery, userId: string) {
    const maxHistory = this.getMaxHistoryPerUser();
    const where: Prisma.ValidationSessionWhereInput = {
      userId,
    };

    if (query.profileCode && query.profileCode !== 'ALL') {
      where.profile = { code: query.profileCode };
    }

    if (query.status && query.status !== 'ALL') {
      if (Object.values(ValidationStatus).includes(query.status as ValidationStatus)) {
        where.overallStatus = query.status as ValidationStatus;
      }
    }

    if (query.search && query.search.trim().length > 0) {
      const q = query.search.trim();
      if (isValidUuid(q)) {
        where.OR = [
          { id: q },
          { fileName: { contains: q, mode: 'insensitive' } },
        ];
      } else {
        where.fileName = { contains: q, mode: 'insensitive' };
      }
    }

    const sessions = await this.prisma.validationSession.findMany({
      where,
      include: SESSION_INCLUDE,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: maxHistory,
    });

    return sessions.map(serializeSession);
  }

  async findOne(id: string, userId: string) {
    if (!isValidUuid(id)) {
      throw new NotFoundException(`Sesi validasi '${id}' tidak ditemukan.`);
    }

    const session = await this.prisma.validationSession.findFirst({
      where: { id, userId },
      include: SESSION_INCLUDE,
    });

    if (!session) {
      throw new NotFoundException(`Sesi validasi '${id}' tidak ditemukan.`);
    }

    return serializeSession(session);
  }
}
