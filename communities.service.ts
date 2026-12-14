import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { User, UserDocument } from '../users/schemas/user.schema';
import { rethrowMongoError } from '../common/mongo/mongo-error.util';
import { AddMemberDto } from './dto/add-member.dto';
import { CreateCommunityDto } from './dto/create-community.dto';
import { UpdateCommunityDto } from './dto/update-community.dto';
import { Community, CommunityDocument } from './schemas/community.schema';
import { Membership, MembershipDocument, MembershipRole } from './schemas/membership.schema';
import { createSlug } from './slug.util';

@Injectable()
export class CommunitiesService {
  constructor(
    @InjectModel(Community.name) private readonly communityModel: Model<CommunityDocument>,
    @InjectModel(Membership.name) private readonly membershipModel: Model<MembershipDocument>,
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
  ) {}
  async findAll(search?: string): Promise<CommunityDocument[]> {
    const filter = search?.trim() ? { $text: { $search: search.trim() } } : {};
    return this.communityModel.find(filter).sort({ createdAt: -1 }).exec();
  }
  async findOne(id: string): Promise<CommunityDocument> {
    const community = await this.communityModel.findById(id).exec();
    if (!community) throw new NotFoundException(`Community ${id} was not found`);
    return community;
  }
  async create(dto: CreateCommunityDto, creatorId: string): Promise<CommunityDocument> {
    const userExists = await this.userModel.exists({ _id: creatorId });
    if (!userExists) throw new NotFoundException('Signed-in user was not found');
    try {
      const community = await this.communityModel.create({
        name: dto.name, slug: createSlug(dto.name), description: dto.description,
        type: dto.type, createdBy: new Types.ObjectId(creatorId),
      });
      try {
        await this.membershipModel.create({
          userId: new Types.ObjectId(creatorId), communityId: community._id, role: MembershipRole.ADMIN,
        });
      } catch (error) {
        await this.communityModel.deleteOne({ _id: community._id }).exec();
        return rethrowMongoError(error);
      }
      return community;
    } catch (error) { return rethrowMongoError(error); }
  }
  async update(id: string, dto: UpdateCommunityDto): Promise<CommunityDocument> {
    const update: Record<string, unknown> = { ...dto };
    if (dto.name) update.slug = createSlug(dto.name);
    try {
      const community = await this.communityModel.findByIdAndUpdate(id, update, { new: true, runValidators: true }).exec();
      if (!community) throw new NotFoundException(`Community ${id} was not found`);
      return community;
    } catch (error) { return rethrowMongoError(error); }
  }
  async addMember(communityId: string, dto: AddMemberDto): Promise<MembershipDocument> {
    const [community, user] = await Promise.all([
      this.communityModel.exists({ _id: communityId }), this.userModel.exists({ _id: dto.userId }),
    ]);
    if (!community) throw new NotFoundException(`Community ${communityId} was not found`);
    if (!user) throw new NotFoundException(`User ${dto.userId} was not found`);
    try {
      return await this.membershipModel.create({
        communityId: new Types.ObjectId(communityId), userId: new Types.ObjectId(dto.userId), role: MembershipRole.MEMBER,
      });
    } catch (error) { return rethrowMongoError(error); }
  }
}
