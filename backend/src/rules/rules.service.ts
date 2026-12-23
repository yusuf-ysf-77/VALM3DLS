import { Injectable } from '@nestjs/common';
import { Prisma, RuleDomain } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { serializeRule } from '../common/serializers/api-serializers';

export interface FindRulesQuery {
  profileCode?: string;
  domain?: string;
  tier?: string;
  activeOnly?: string;
}

@Injectable()
export class RulesService {
  constructor(private readonly prisma: PrismaService) {}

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
}
