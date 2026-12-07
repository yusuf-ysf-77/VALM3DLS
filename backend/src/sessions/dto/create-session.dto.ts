import { FileFormat, RuleDomain, SeverityLevel, ValidationStatus } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';

export class CreateDefectInputDto {
  @IsOptional()
  @IsString()
  ruleId?: string;

  @IsOptional()
  @IsString()
  ruleCode?: string;

  @IsEnum(RuleDomain)
  domain: RuleDomain;

  @IsEnum(SeverityLevel)
  severity: SeverityLevel;

  @IsString()
  @IsNotEmpty()
  message: string;

  @IsString()
  fixSteps: string;

  @IsOptional()
  visualMarkerJson?: Record<string, unknown> | null;
}

export class CreateTraceLogInputDto {
  @IsOptional()
  @IsString()
  ruleId?: string;

  @IsOptional()
  @IsString()
  ruleCode?: string;

  @IsInt()
  @Min(1)
  cycleStep: number;

  @IsArray()
  conflictSetJson: string[];

  @IsInt()
  salienceUsed: number;

  @IsInt()
  specificityUsed: number;

  @IsString()
  derivedFact: string;

  @IsOptional()
  @IsString()
  executedAt?: string;
}

export class CreateSessionDto {
  @IsOptional()
  @IsString()
  userId?: string | null;

  @IsOptional()
  @IsString()
  profileId?: string;

  @IsOptional()
  @IsString()
  profileCode?: string;

  @IsString()
  @IsNotEmpty()
  fileName: string;

  @IsEnum(FileFormat)
  fileFormat: FileFormat;

  @IsNumber()
  @Min(0)
  fileSizeMb: number;

  @IsInt()
  @Min(0)
  triangleCount: number;

  @IsBoolean()
  fastMode: boolean;

  @IsEnum(ValidationStatus)
  overallStatus: ValidationStatus;

  @IsInt()
  @Min(0)
  processingMs: number;

  @IsOptional()
  @IsObject()
  metricsJson?: Record<string, unknown>;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateDefectInputDto)
  defects?: CreateDefectInputDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateTraceLogInputDto)
  traceLogs?: CreateTraceLogInputDto[];
}
