import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { CurrentUser, AuthenticatedUser } from '../common/auth/current-user.decorator';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe';
import { AddMemberDto } from './dto/add-member.dto';
import { CreateCommunityDto } from './dto/create-community.dto';
import { UpdateCommunityDto } from './dto/update-community.dto';
import { CommunityRoles } from './decorators/community-roles.decorator';
import { CommunityRolesGuard } from './guards/community-roles.guard';
import { MembershipRole } from './schemas/membership.schema';
import { CommunitiesService } from './communities.service';

@Controller('api/communities')
export class CommunitiesController {
  constructor(private readonly communitiesService: CommunitiesService) {}
  @Get() findAll(@Query('search') search?: string) { return this.communitiesService.findAll(search); }
  @Get(':id') findOne(@Param('id', ParseObjectIdPipe) id: string) { return this.communitiesService.findOne(id); }
  @Post() create(@Body() dto: CreateCommunityDto, @CurrentUser() user: AuthenticatedUser) {
    return this.communitiesService.create(dto, user.sub);
  }
  @Post(':id/members')
  addMember(@Param('id', ParseObjectIdPipe) id: string, @Body() dto: AddMemberDto) {
    return this.communitiesService.addMember(id, dto);
  }
  @Patch(':id')
  @UseGuards(CommunityRolesGuard)
  @CommunityRoles(MembershipRole.ADMIN)
  update(@Param('id', ParseObjectIdPipe) id: string, @Body() dto: UpdateCommunityDto) {
    return this.communitiesService.update(id, dto);
  }
}
