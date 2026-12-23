import { ConfigService } from '@nestjs/config';
import { FileFormat, NormalConvention, ValidationStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { SessionsService } from './sessions.service';

describe('SessionsService — Rolling Limit 50 Sesi per Akun', () => {
  const USER_A = '11111111-1111-4111-8111-111111111111';
  const USER_B = '22222222-2222-4222-8222-222222222222';
  const PROFILE_ID = '33333333-3333-4333-8333-333333333333';

  const mockProfile = {
    id: PROFILE_ID,
    code: 'BLENDER_TO_UE5',
    name: 'Blender -> Unreal Engine 5',
    sourceSoftware: 'Blender',
    targetSoftware: 'Unreal Engine 5',
    unitScale: 100,
    upAxis: '+Z',
    handedness: 'LEFT_HANDED',
    normalConvention: NormalConvention.DIRECTX,
    isActive: true,
  };

  it('menyimpan sesi ke-51 otomatis menghapus sesi paling lama milik user A tanpa menyentuh sesi user B', async () => {
    interface StoredSession {
      id: string;
      userId: string;
      profileId: string;
      fileName: string;
      fileFormat: FileFormat;
      fileSizeMb: number;
      triangleCount: number;
      fastMode: boolean;
      overallStatus: ValidationStatus;
      processingMs: number;
      metricsJson: Record<string, unknown>;
      createdAt: Date;
      profile: typeof mockProfile;
      defects: never[];
      traceLogs: never[];
    }

    const store: StoredSession[] = [
      {
        id: '99999999-9999-4999-8999-999999999999',
        userId: USER_B,
        profileId: PROFILE_ID,
        fileName: 'user_b_asset.glb',
        fileFormat: FileFormat.GLB,
        fileSizeMb: 4.0,
        triangleCount: 2000,
        fastMode: false,
        overallStatus: ValidationStatus.PASS,
        processingMs: 5,
        metricsJson: {},
        createdAt: new Date('2026-12-01T00:00:00.000Z'),
        profile: mockProfile,
        defects: [],
        traceLogs: [],
      },
    ];

    let seq = 0;
    const txClient = {
      validationSession: {
        create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
          seq += 1;
          const record: StoredSession = {
            id: `00000000-0000-4000-8000-${String(seq).padStart(12, '0')}`,
            userId: data.userId as string,
            profileId: data.profileId as string,
            fileName: data.fileName as string,
            fileFormat: data.fileFormat as FileFormat,
            fileSizeMb: data.fileSizeMb as number,
            triangleCount: data.triangleCount as number,
            fastMode: data.fastMode as boolean,
            overallStatus: data.overallStatus as ValidationStatus,
            processingMs: data.processingMs as number,
            metricsJson: (data.metricsJson as Record<string, unknown>) || {},
            createdAt: new Date(Date.UTC(2026, 11, 7, 0, seq, 0)),
            profile: mockProfile,
            defects: [],
            traceLogs: [],
          };
          store.push(record);
          return record;
        }),
        findMany: jest.fn(async ({ where }: { where: { userId?: string } }) => {
          return store
            .filter((s) => !where.userId || s.userId === where.userId)
            .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
        }),
        deleteMany: jest.fn(
          async ({ where }: { where: { id: { in: string[] }; userId: string } }) => {
            const ids = new Set(where.id.in);
            let count = 0;
            for (let i = store.length - 1; i >= 0; i -= 1) {
              if (store[i].userId === where.userId && ids.has(store[i].id)) {
                store.splice(i, 1);
                count += 1;
              }
            }
            return { count };
          },
        ),
      },
    };

    const prisma = {
      softwareProfile: {
        findUnique: jest.fn().mockResolvedValue(mockProfile),
      },
      validationRule: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      validationSession: txClient.validationSession,
      $transaction: jest.fn(async (cb: (tx: typeof txClient) => Promise<unknown>) => cb(txClient)),
    } as unknown as PrismaService;

    const config = {
      get: jest.fn((key: string) => (key === 'MAX_HISTORY_PER_USER' ? '50' : undefined)),
    } as unknown as ConfigService;

    const service = new SessionsService(prisma, config);

    let lastResponse: Awaited<ReturnType<SessionsService['create']>> | null = null;
    for (let i = 1; i <= 51; i += 1) {
      lastResponse = await service.create(
        {
          profileCode: 'BLENDER_TO_UE5',
          fileName: `asset_${String(i).padStart(2, '0')}.glb`,
          fileFormat: FileFormat.GLB,
          fileSizeMb: 2.5,
          triangleCount: 1500,
          fastMode: false,
          overallStatus: ValidationStatus.PASS,
          processingMs: 8,
          metricsJson: {},
          defects: [],
          traceLogs: [],
        },
        USER_A,
      );
    }

    expect(lastResponse?.historyCount).toBe(50);
    expect(lastResponse?.historyLimit).toBe(50);
    expect(lastResponse?.prunedOldestCount).toBe(1);

    const userASessions = await service.findAll({}, USER_A);
    expect(userASessions).toHaveLength(50);
    expect(userASessions[0].fileName).toBe('asset_51.glb');
    expect(userASessions[49].fileName).toBe('asset_02.glb');
    expect(userASessions.some((s) => s.fileName === 'asset_01.glb')).toBe(false);

    // User B's session must remain untouched
    const userBSessions = await service.findAll({}, USER_B);
    expect(userBSessions).toHaveLength(1);
    expect(userBSessions[0].fileName).toBe('user_b_asset.glb');
  });
});
