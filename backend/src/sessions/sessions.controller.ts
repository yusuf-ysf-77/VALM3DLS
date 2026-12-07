import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AuthenticatedUser } from '../auth/jwt.strategy';
import { CreateSessionDto } from './dto/create-session.dto';
import { FindSessionsQuery, SessionsService } from './sessions.service';

@Controller('sessions')
@UseGuards(JwtAuthGuard)
export class SessionsController {
  constructor(private readonly sessionsService: SessionsService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(
    @Body() dto: CreateSessionDto,
    @Req() req: { user: AuthenticatedUser },
  ) {
    return this.sessionsService.create(dto, req.user.userId);
  }

  @Get()
  findAll(
    @Query() query: FindSessionsQuery,
    @Req() req: { user: AuthenticatedUser },
  ) {
    return this.sessionsService.findAll(query, req.user.userId);
  }

  @Get(':id')
  findOne(
    @Param('id') id: string,
    @Req() req: { user: AuthenticatedUser },
  ) {
    return this.sessionsService.findOne(id, req.user.userId);
  }
}
