import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { serializeProfile } from '../common/serializers/api-serializers';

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
}
