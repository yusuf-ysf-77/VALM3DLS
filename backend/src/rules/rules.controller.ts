import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AdminOriginGuard } from '../auth/admin-origin.guard';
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
  @UseGuards(AdminOriginGuard)
  create(@Body() dto: CreateRuleDto) {
    return this.rulesService.create(dto);
  }

  @Post('reset-seed')
  @UseGuards(AdminOriginGuard)
  resetSeed() {
    return this.rulesService.resetToSeed();
  }

  @Patch(':id')
  @UseGuards(AdminOriginGuard)
  update(@Param('id') id: string, @Body() dto: UpdateRuleDto) {
    return this.rulesService.update(id, dto);
  }

  @Delete(':id')
  @UseGuards(AdminOriginGuard)
  remove(@Param('id') id: string) {
    return this.rulesService.remove(id);
  }
}
