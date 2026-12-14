import { IsOptional, IsString, MaxLength } from 'class-validator';
export class UpdateCommunityDto {
  @IsOptional() @IsString() @MaxLength(120) name?: string;
  @IsOptional() @IsString() @MaxLength(2000) description?: string;
  @IsOptional() @IsString() @MaxLength(80) type?: string;
}
