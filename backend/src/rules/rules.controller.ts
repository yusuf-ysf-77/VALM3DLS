import { Controller, Get, Query } from '@nestjs/common';
import { FindRulesQuery, RulesService } from './rules.service';

@Controller('rules')
export class RulesController {
  constructor(private readonly rulesService: RulesService) {}

  @Get()
  findAll(@Query() query: FindRulesQuery) {
    return this.rulesService.findAll(query);
  }
}
