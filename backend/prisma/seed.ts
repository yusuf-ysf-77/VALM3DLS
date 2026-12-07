import * as fs from 'fs';
import * as path from 'path';
import * as bcrypt from 'bcryptjs';
import {
  NormalConvention,
  Prisma,
  PrismaClient,
  RuleDomain,
  SeverityLevel,
  UserRole,
} from '@prisma/client';

const prisma = new PrismaClient();

interface SeedProfile {
  code: string;
  name: string;
  sourceSoftware: string;
  targetSoftware: string;
  unitScale: number;
  upAxis: string;
  handedness: string;
  normalConvention: NormalConvention;
  isActive: boolean;
}

interface SeedRule {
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
}

interface SeedPayload {
  version: string;
  softwareProfiles: SeedProfile[];
  rules: SeedRule[];
}

async function main() {
  const seedPath = path.resolve(__dirname, '../../prisma/rules.seed.json');
  const raw = fs.readFileSync(seedPath, 'utf-8');
  const payload = JSON.parse(raw) as SeedPayload;

  // 1. Upsert default ADMIN and USER accounts (bcryptjs, zero native compilation)
  const adminPasswordHash = await bcrypt.hash('AdminValmedls2026!', 10);
  const userPasswordHash = await bcrypt.hash('CreatorValmedls2026!', 10);

  const adminUser = await prisma.user.upsert({
    where: { email: 'admin@valmedls.local' },
    update: {
      name: 'Pakar 3D / Admin VALMEDLS',
      passwordHash: adminPasswordHash,
      role: UserRole.ADMIN,
    },
    create: {
      name: 'Pakar 3D / Admin VALMEDLS',
      email: 'admin@valmedls.local',
      passwordHash: adminPasswordHash,
      role: UserRole.ADMIN,
    },
  });

  await prisma.user.upsert({
    where: { email: 'creator@valmedls.local' },
    update: {
      name: 'Kreator 3D Demo VALMEDLS',
      passwordHash: userPasswordHash,
      role: UserRole.USER,
    },
    create: {
      name: 'Kreator 3D Demo VALMEDLS',
      email: 'creator@valmedls.local',
      passwordHash: userPasswordHash,
      role: UserRole.USER,
    },
  });

  // 2. Upsert 4 bidirectional software profiles
  const profileIdByCode = new Map<string, string>();
  for (const profile of payload.softwareProfiles) {
    const saved = await prisma.softwareProfile.upsert({
      where: { code: profile.code },
      update: {
        name: profile.name,
        sourceSoftware: profile.sourceSoftware,
        targetSoftware: profile.targetSoftware,
        unitScale: profile.unitScale,
        upAxis: profile.upAxis,
        handedness: profile.handedness,
        normalConvention: profile.normalConvention,
        isActive: profile.isActive,
      },
      create: {
        code: profile.code,
        name: profile.name,
        sourceSoftware: profile.sourceSoftware,
        targetSoftware: profile.targetSoftware,
        unitScale: profile.unitScale,
        upAxis: profile.upAxis,
        handedness: profile.handedness,
        normalConvention: profile.normalConvention,
        isActive: profile.isActive,
      },
    });
    profileIdByCode.set(saved.code, saved.id);
  }

  // 3. Upsert all 65 production rules from prisma/rules.seed.json
  for (const rule of payload.rules) {
    const resolvedProfileId = rule.profileCode
      ? (profileIdByCode.get(rule.profileCode) ?? null)
      : null;

    if (rule.profileCode && !resolvedProfileId) {
      throw new Error(
        `Profil rute '${rule.profileCode}' pada aturan '${rule.ruleCode}' tidak ditemukan.`,
      );
    }

    await prisma.validationRule.upsert({
      where: { ruleCode: rule.ruleCode },
      update: {
        profileId: resolvedProfileId,
        updatedById: adminUser.id,
        name: rule.name,
        domain: rule.domain,
        tier: rule.tier,
        severity: rule.severity,
        salience: rule.salience,
        conditionsJson: rule.conditionsJson,
        actionsJson: rule.actionsJson,
        recommendation: rule.recommendation,
        visualMarker: rule.visualMarker,
        isActive: rule.isActive,
      },
      create: {
        profileId: resolvedProfileId,
        updatedById: adminUser.id,
        ruleCode: rule.ruleCode,
        name: rule.name,
        domain: rule.domain,
        tier: rule.tier,
        severity: rule.severity,
        salience: rule.salience,
        conditionsJson: rule.conditionsJson,
        actionsJson: rule.actionsJson,
        recommendation: rule.recommendation,
        visualMarker: rule.visualMarker,
        isActive: rule.isActive,
      },
    });
  }

  const [profileCount, ruleCount, userCount] = await Promise.all([
    prisma.softwareProfile.count(),
    prisma.validationRule.count(),
    prisma.user.count(),
  ]);

  console.log(
    `[VALMEDLS Seed] Selesai (v${payload.version}): ${profileCount} software_profiles, ${ruleCount} validation_rules, ${userCount} users.`,
  );
}

main()
  .catch((err) => {
    console.error('[VALMEDLS Seed Error]', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
