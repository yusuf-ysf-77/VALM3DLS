import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { isValidUuid, serializeProfile } from '../common/serializers/api-serializers';
import { UpdateProfileDto } from './dto/update-profile.dto';

const ROUTE_ORDER = [
  'BLENDER_TO_UE5',
  'UE5_TO_BLENDER',
  'BLENDER_TO_UNITY',
  'UNITY_TO_BLENDER',
];

@Injectable()
export class ProfilesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    const profiles = await this.prisma.softwareProfile.findMany({
      orderBy: { code: 'asc' },
    });
    profiles.sort((a, b) => {
      const ia = ROUTE_ORDER.indexOf(a.code);
      const ib = ROUTE_ORDER.indexOf(b.code);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
    return profiles.map(serializeProfile);
  }

  async update(idOrCode: string, dto: UpdateProfileDto) {
    const existing = isValidUuid(idOrCode)
      ? await this.prisma.softwareProfile.findUnique({ where: { id: idOrCode } })
      : await this.prisma.softwareProfile.findUnique({ where: { code: idOrCode } });

    if (!existing) {
      throw new NotFoundException(`Profil rute '${idOrCode}' tidak ditemukan.`);
    }

    const updated = await this.prisma.softwareProfile.update({
      where: { id: existing.id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.unitScale !== undefined ? { unitScale: dto.unitScale } : {}),
        ...(dto.upAxis !== undefined ? { upAxis: dto.upAxis } : {}),
        ...(dto.handedness !== undefined ? { handedness: dto.handedness } : {}),
        ...(dto.normalConvention !== undefined ? { normalConvention: dto.normalConvention } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      },
    });

    return serializeProfile(updated);
  }
}
