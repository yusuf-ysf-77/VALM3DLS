import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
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
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateSessionDto) {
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

    // 2. Validate optional userId
    let resolvedUserId: string | null = null;
    if (dto.userId && isValidUuid(dto.userId)) {
      const u = await this.prisma.user.findUnique({ where: { id: dto.userId } });
      if (u) resolvedUserId = u.id;
    }

    // 3. Batch-resolve all ruleId / ruleCode references for defects and traceLogs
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

    // 4. Atomic Prisma $transaction
    const created = await this.prisma.$transaction(async (tx) => {
      const session = await tx.validationSession.create({
        data: {
          userId: resolvedUserId,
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

      return session;
    });

    return serializeSession(created);
  }

  async findAll(query: FindSessionsQuery) {
    const where: Prisma.ValidationSessionWhereInput = {};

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
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    return sessions.map(serializeSession);
  }

  async findOne(id: string) {
    if (!isValidUuid(id)) {
      throw new NotFoundException(`Sesi validasi '${id}' tidak ditemukan.`);
    }

    const session = await this.prisma.validationSession.findUnique({
      where: { id },
      include: SESSION_INCLUDE,
    });

    if (!session) {
      throw new NotFoundException(`Sesi validasi '${id}' tidak ditemukan.`);
    }

    return serializeSession(session);
  }
}
