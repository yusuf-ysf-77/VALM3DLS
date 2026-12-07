import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { CreateRuleDto, UpdateRuleDto } from './dto/rule.dto';
import { FindRulesQuery, RulesService } from './rules.service';

@Controller('rules')
export class RulesController {
  constructor(private readonly rulesService: RulesService) {}

  @Get()
  findAll(@Query() query: FindRulesQuery) {
    return this.rulesService.findAll(query);
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  create(
    @Body() dto: CreateRuleDto,
    @Req() req: { user?: { id: string } },
  ) {
    return this.rulesService.create(dto, req.user?.id);
  }

  @Post('reset-seed')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  resetSeed(@Req() req: { user?: { id: string } }) {
    return this.rulesService.resetToSeed(req.user?.id);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateRuleDto,
    @Req() req: { user?: { id: string } },
  ) {
    return this.rulesService.update(id, dto, req.user?.id);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  remove(
    @Param('id') id: string,
    @Req() req: { user?: { id: string } },
  ) {
    return this.rulesService.remove(id, req.user?.id);
  }
}
