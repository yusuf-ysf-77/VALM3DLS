import { NormalConvention } from '@prisma/client';
import { IsBoolean, IsEnum, IsIn, IsNumber, IsOptional, IsString } from 'class-validator';

export class UpdateProfileDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsNumber()
  unitScale?: number;

  @IsOptional()
  @IsIn(['+Z', '+Y'])
  upAxis?: string;

  @IsOptional()
  @IsIn(['LEFT_HANDED', 'RIGHT_HANDED'])
  handedness?: string;

  @IsOptional()
  @IsEnum(NormalConvention)
  normalConvention?: NormalConvention;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
