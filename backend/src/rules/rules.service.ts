import * as fs from 'fs';
import * as path from 'path';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { NormalConvention, Prisma, RuleDomain, SeverityLevel } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { isValidUuid, serializeRule } from '../common/serializers/api-serializers';
import { CreateRuleDto, UpdateRuleDto } from './dto/rule.dto';
import { validateActionsJson, validateConditionsJson } from './validators/rule-json.validator';

export interface FindRulesQuery {
  profileCode?: string;
  domain?: string;
  tier?: string;
  activeOnly?: string;
}

@Injectable()
export class RulesService {
  constructor(private readonly prisma: PrismaService) {}

  private async resolveProfileId(
    profileId?: string | null,
    profileCode?: string | null,
  ): Promise<string | null> {
    if (profileCode === null || profileCode === '' || profileCode === 'ALL') {
      if (!profileId) return null;
    }

    if (profileCode && profileCode !== 'ALL') {
      const found = await this.prisma.softwareProfile.findUnique({
        where: { code: profileCode },
      });
      if (!found) {
        throw new BadRequestException(`Profil rute '${profileCode}' tidak ditemukan.`);
      }
      return found.id;
    }

    if (profileId) {
      if (!isValidUuid(profileId)) {
        // Fallback: allow passing profileCode via profileId field safely
        const byCode = await this.prisma.softwareProfile.findUnique({
          where: { code: profileId },
        });
        if (byCode) return byCode.id;
        throw new BadRequestException(`profileId '${profileId}' bukan UUID atau kode rute valid.`);
      }
      const found = await this.prisma.softwareProfile.findUnique({
        where: { id: profileId },
      });
      if (!found) {
        throw new BadRequestException(`Profil rute dengan ID '${profileId}' tidak ditemukan.`);
      }
      return found.id;
    }

    return null;
  }

  async findAll(query: FindRulesQuery) {
    const where: Prisma.ValidationRuleWhereInput = {};

    if (query.activeOnly === 'true') {
      where.isActive = true;
    }

    if (query.domain && query.domain !== 'ALL') {
      if (Object.values(RuleDomain).includes(query.domain as RuleDomain)) {
        where.domain = query.domain as RuleDomain;
      }
    }

    if (query.tier && query.tier !== 'ALL') {
      const parsedTier = Number(query.tier);
      if ([1, 2, 3].includes(parsedTier)) {
        where.tier = parsedTier;
      }
    }

    if (query.profileCode && query.profileCode !== 'ALL') {
      if (query.profileCode === 'UNIVERSAL') {
        where.profileId = null;
      } else {
        const profile = await this.prisma.softwareProfile.findUnique({
          where: { code: query.profileCode },
        });
        if (profile) {
          where.OR = [{ profileId: profile.id }, { profileId: null }];
        } else {
          where.profileId = null;
        }
      }
    }

    const rules = await this.prisma.validationRule.findMany({
      where,
      include: { profile: true },
      orderBy: [{ tier: 'asc' }, { salience: 'desc' }, { ruleCode: 'asc' }],
    });

    return rules.map(serializeRule);
  }

  async create(dto: CreateRuleDto, adminUserId?: string) {
    validateConditionsJson(dto.conditionsJson);
    validateActionsJson(dto.actionsJson);

    const normalizedCode = dto.ruleCode.trim().toUpperCase();
    const existingCode = await this.prisma.validationRule.findUnique({
      where: { ruleCode: normalizedCode },
    });
    if (existingCode) {
      throw new ConflictException(
        `Kode aturan '${normalizedCode}' sudah digunakan. Gunakan kode unik lain.`,
      );
    }

    const resolvedProfileId = await this.resolveProfileId(dto.profileId, dto.profileCode);

    const created = await this.prisma.validationRule.create({
      data: {
        profileId: resolvedProfileId,
        updatedById: adminUserId ?? null,
        ruleCode: normalizedCode,
        name: dto.name.trim(),
        domain: dto.domain,
        tier: dto.tier,
        severity: dto.severity,
        salience: dto.salience,
        conditionsJson: dto.conditionsJson as Prisma.InputJsonValue,
        actionsJson: dto.actionsJson as Prisma.InputJsonValue,
        recommendation: dto.recommendation.trim(),
        visualMarker: dto.visualMarker ? dto.visualMarker.trim() : null,
        isActive: dto.isActive ?? true,
      },
      include: { profile: true },
    });

    return serializeRule(created);
  }

  async update(id: string, dto: UpdateRuleDto, adminUserId?: string) {
    if (!isValidUuid(id)) {
      throw new NotFoundException(`Aturan dengan ID '${id}' tidak ditemukan.`);
    }

    const existing = await this.prisma.validationRule.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Aturan dengan ID '${id}' tidak ditemukan.`);
    }

    if (dto.conditionsJson !== undefined) {
      validateConditionsJson(dto.conditionsJson);
    }
    if (dto.actionsJson !== undefined) {
      validateActionsJson(dto.actionsJson);
    }

    const data: Prisma.ValidationRuleUncheckedUpdateInput = {
      updatedById: adminUserId ?? existing.updatedById,
    };

    if (dto.ruleCode !== undefined) {
      const normalizedCode = dto.ruleCode.trim().toUpperCase();
      if (normalizedCode !== existing.ruleCode) {
        const dup = await this.prisma.validationRule.findUnique({
          where: { ruleCode: normalizedCode },
        });
        if (dup) {
          throw new ConflictException(
            `Kode aturan '${normalizedCode}' sudah digunakan oleh aturan lain.`,
          );
        }
      }
      data.ruleCode = normalizedCode;
    }

    if (dto.profileCode !== undefined || dto.profileId !== undefined) {
      data.profileId = await this.resolveProfileId(dto.profileId, dto.profileCode);
    }

    if (dto.name !== undefined) data.name = dto.name.trim();
    if (dto.domain !== undefined) data.domain = dto.domain;
    if (dto.tier !== undefined) data.tier = dto.tier;
    if (dto.severity !== undefined) data.severity = dto.severity;
    if (dto.salience !== undefined) data.salience = dto.salience;
    if (dto.conditionsJson !== undefined) {
      data.conditionsJson = dto.conditionsJson as Prisma.InputJsonValue;
    }
    if (dto.actionsJson !== undefined) {
      data.actionsJson = dto.actionsJson as Prisma.InputJsonValue;
    }
    if (dto.recommendation !== undefined) data.recommendation = dto.recommendation.trim();
    if (dto.visualMarker !== undefined) {
      data.visualMarker = dto.visualMarker ? dto.visualMarker.trim() : null;
    }
    if (dto.isActive !== undefined) data.isActive = dto.isActive;

    const updated = await this.prisma.validationRule.update({
      where: { id },
      data,
      include: { profile: true },
    });

    return serializeRule(updated);
  }

  async remove(id: string, adminUserId?: string) {
    if (!isValidUuid(id)) {
      throw new NotFoundException(`Aturan dengan ID '${id}' tidak ditemukan.`);
    }

    const existing = await this.prisma.validationRule.findUnique({
      where: { id },
      include: {
        profile: true,
        _count: {
          select: {
            defects: true,
            traceLogs: true,
          },
        },
      },
    });

    if (!existing) {
      throw new NotFoundException(`Aturan dengan ID '${id}' tidak ditemukan.`);
    }

    const referencedCount = existing._count.defects + existing._count.traceLogs;
    if (referencedCount > 0) {
      const softDeleted = await this.prisma.validationRule.update({
        where: { id },
        data: {
          isActive: false,
          updatedById: adminUserId ?? existing.updatedById,
        },
        include: { profile: true },
      });
      return {
        deletedMode: 'soft' as const,
        rule: serializeRule(softDeleted),
        message: `Aturan ${softDeleted.ruleCode} masih direferensikan oleh riwayat sesi validasi (${referencedCount} catatan), sehingga dinonaktifkan (soft-delete) agar integritas audit tetap terjaga.`,
      };
    }

    const hardDeleted = await this.prisma.validationRule.delete({
      where: { id },
      include: { profile: true },
    });

    return {
      deletedMode: 'hard' as const,
      rule: serializeRule(hardDeleted),
      message: `Aturan ${hardDeleted.ruleCode} berhasil dihapus permanen dari PostgreSQL.`,
    };
  }

  async resetToSeed(adminUserId?: string) {
    const candidatePaths = [
      path.resolve(__dirname, '../../../prisma/rules.seed.json'),
      path.resolve(__dirname, '../../../../prisma/rules.seed.json'),
      path.resolve(process.cwd(), '../prisma/rules.seed.json'),
    ];
    const seedPath = candidatePaths.find((p) => fs.existsSync(p));
    if (!seedPath) {
      throw new NotFoundException('Berkas prisma/rules.seed.json tidak ditemukan di server.');
    }

    const raw = fs.readFileSync(seedPath, 'utf-8');
    const payload = JSON.parse(raw) as {
      softwareProfiles: Array<{
        code: string;
        name: string;
        sourceSoftware: string;
        targetSoftware: string;
        unitScale: number;
        upAxis: string;
        handedness: string;
        normalConvention: NormalConvention;
        isActive: boolean;
      }>;
      rules: Array<{
        ruleCode: string;
        name: string;
        profileCode: string | null;
        domain: RuleDomain;
        tier: number;
        severity: SeverityLevel;
        salience: number;
        conditionsJson: Prisma.InputJsonValue;
        actionsJson: Prisma.InputJsonValue;
        recommendation: string;
        visualMarker: string | null;
        isActive: boolean;
      }>;
    };

    await this.prisma.$transaction(async (tx) => {
      const profileIdByCode = new Map<string, string>();
      for (const p of payload.softwareProfiles) {
        const saved = await tx.softwareProfile.upsert({
          where: { code: p.code },
          update: {
            name: p.name,
            sourceSoftware: p.sourceSoftware,
            targetSoftware: p.targetSoftware,
            unitScale: p.unitScale,
            upAxis: p.upAxis,
            handedness: p.handedness,
            normalConvention: p.normalConvention,
            isActive: p.isActive,
          },
          create: {
            code: p.code,
            name: p.name,
            sourceSoftware: p.sourceSoftware,
            targetSoftware: p.targetSoftware,
            unitScale: p.unitScale,
            upAxis: p.upAxis,
            handedness: p.handedness,
            normalConvention: p.normalConvention,
            isActive: p.isActive,
          },
        });
        profileIdByCode.set(saved.code, saved.id);
      }

      for (const r of payload.rules) {
        const resolvedProfileId = r.profileCode
          ? (profileIdByCode.get(r.profileCode) ?? null)
          : null;

        await tx.validationRule.upsert({
          where: { ruleCode: r.ruleCode },
          update: {
            profileId: resolvedProfileId,
            updatedById: adminUserId ?? null,
            name: r.name,
            domain: r.domain,
            tier: r.tier,
            severity: r.severity,
            salience: r.salience,
            conditionsJson: r.conditionsJson,
            actionsJson: r.actionsJson,
            recommendation: r.recommendation,
            visualMarker: r.visualMarker,
            isActive: true,
          },
          create: {
            profileId: resolvedProfileId,
            updatedById: adminUserId ?? null,
            ruleCode: r.ruleCode,
            name: r.name,
            domain: r.domain,
            tier: r.tier,
            severity: r.severity,
            salience: r.salience,
            conditionsJson: r.conditionsJson,
            actionsJson: r.actionsJson,
            recommendation: r.recommendation,
            visualMarker: r.visualMarker,
            isActive: true,
          },
        });
      }
    });

    const allRules = await this.findAll({});
    return {
      count: payload.rules.length,
      rules: allRules,
      message: `Basis pengetahuan berhasil dipulihkan ke ${payload.rules.length} aturan resmi prisma/rules.seed.json.`,
    };
  }
}
