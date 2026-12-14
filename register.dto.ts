import { IsArray, IsEmail, IsOptional, IsString, MinLength, MaxLength } from 'class-validator';
export class RegisterDto {
  @IsString() @MaxLength(120) name!: string;
  @IsEmail() email!: string;
  @IsString() @MinLength(10) @MaxLength(128) password!: string;
  @IsOptional() @IsString() @MaxLength(500) bio?: string;
  @IsOptional() @IsString() @MaxLength(120) location?: string;
  @IsOptional() @IsArray() @IsString({ each: true }) skills?: string[];
}
