import { RuleDomain, SeverityLevel } from '@prisma/client';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

export class CreateRuleDto {
  @IsOptional()
  @IsString()
  profileId?: string | null;

  @IsOptional()
  @IsString()
  profileCode?: string | null;

  @IsString()
  @IsNotEmpty({ message: 'Kode aturan (ruleCode) wajib diisi.' })
  ruleCode: string;

  @IsString()
  @IsNotEmpty({ message: 'Nama aturan wajib diisi.' })
  name: string;

  @IsEnum(RuleDomain)
  domain: RuleDomain;

  @IsInt()
  @Min(1)
  @Max(3)
  tier: number;

  @IsEnum(SeverityLevel)
  severity: SeverityLevel;

  @IsInt()
  @Min(1)
  @Max(100)
  salience: number;

  @IsObject()
  conditionsJson: Record<string, unknown>;

  @IsObject()
  actionsJson: Record<string, unknown>;

  @IsString()
  @IsNotEmpty({ message: 'Rekomendasi perbaikan teknis wajib diisi.' })
  recommendation: string;

  @IsOptional()
  @IsString()
  visualMarker?: string | null;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateRuleDto {
  @IsOptional()
  @IsString()
  profileId?: string | null;

  @IsOptional()
  @IsString()
  profileCode?: string | null;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  ruleCode?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  name?: string;

  @IsOptional()
  @IsEnum(RuleDomain)
  domain?: RuleDomain;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(3)
  tier?: number;

  @IsOptional()
  @IsEnum(SeverityLevel)
  severity?: SeverityLevel;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  salience?: number;

  @IsOptional()
  @IsObject()
  conditionsJson?: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  actionsJson?: Record<string, unknown>;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  recommendation?: string;

  @IsOptional()
  @IsString()
  visualMarker?: string | null;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
