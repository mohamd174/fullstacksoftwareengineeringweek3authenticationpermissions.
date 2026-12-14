import { CanActivate, ExecutionContext, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Membership, MembershipDocument, MembershipRole } from '../schemas/membership.schema';
import { COMMUNITY_ROLES_KEY } from '../decorators/community-roles.decorator';

@Injectable()
export class CommunityRolesGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @InjectModel(Membership.name) private readonly memberships: Model<MembershipDocument>,
  ) {}
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const roles = this.reflector.getAllAndOverride<MembershipRole[]>(COMMUNITY_ROLES_KEY, [
      context.getHandler(), context.getClass(),
    ]);
    if (!roles?.length) return true;
    const req = context.switchToHttp().getRequest();
    const communityId = req.params.id;
    const userId = req.user?.sub;
    const membership = await this.memberships.findOne({ communityId, userId }).exec();
    if (!membership) throw new NotFoundException('Community membership was not found');
    if (!roles.includes(membership.role)) throw new ForbiddenException('You do not have permission to edit this community');
    return true;
  }
}
