import { SetMetadata } from '@nestjs/common';
import { MembershipRole } from '../schemas/membership.schema';
export const COMMUNITY_ROLES_KEY = 'communityRoles';
export const CommunityRoles = (...roles: MembershipRole[]) => SetMetadata(COMMUNITY_ROLES_KEY, roles);
