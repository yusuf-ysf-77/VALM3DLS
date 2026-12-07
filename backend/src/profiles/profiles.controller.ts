import { Body, Controller, Get, Param, Patch, UseGuards } from '@nestjs/common';
import { AdminOriginGuard } from '../auth/admin-origin.guard';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { ProfilesService } from './profiles.service';

@Controller('profiles')
export class ProfilesController {
  constructor(private readonly profilesService: ProfilesService) {}

  @Get()
  findAll() {
    return this.profilesService.findAll();
  }

  @Patch(':id')
  @UseGuards(AdminOriginGuard)
  update(@Param('id') id: string, @Body() dto: UpdateProfileDto) {
    return this.profilesService.update(id, dto);
  }
}
