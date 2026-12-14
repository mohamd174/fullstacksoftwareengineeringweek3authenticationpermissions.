import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import * as bcrypt from 'bcrypt';
import { Model } from 'mongoose';
import { User, UserDocument } from '../users/schemas/user.schema';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { rethrowMongoError } from '../common/mongo/mongo-error.util';

export interface TokenPair { accessToken: string; refreshToken: string }
@Injectable()
export class AuthService {
  constructor(
    @InjectModel(User.name) private readonly users: Model<UserDocument>,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  private get refreshSecret() {
    const secret = this.config.get<string>('JWT_REFRESH_SECRET');
    if (!secret) throw new Error('JWT_REFRESH_SECRET is not configured');
    return secret;
  }

  private async issueTokens(user: UserDocument): Promise<TokenPair> {
    const payload = { sub: user.id, email: user.email };
    const accessToken = await this.jwt.signAsync(payload, {
      secret: this.config.get<string>('JWT_ACCESS_SECRET'),
      expiresIn: '15m',
    });
    const refreshToken = await this.jwt.signAsync(payload, {
      secret: this.refreshSecret,
      expiresIn: '7d',
    });
    user.refreshTokenHash = await bcrypt.hash(refreshToken, 12);
    await user.save();
    return { accessToken, refreshToken };
  }

  async register(dto: RegisterDto): Promise<{ user: object; tokens: TokenPair }> {
    const passwordHash = await bcrypt.hash(dto.password, 12);
    try {
      const user = await this.users.create({
        name: dto.name, email: dto.email.toLowerCase(), passwordHash,
        profile: { bio: dto.bio, location: dto.location }, skills: dto.skills ?? [],
      });
      const tokens = await this.issueTokens(user);
      return { user: this.safeUser(user), tokens };
    } catch (error) {
      if ((error as any)?.code === 11000) throw new ConflictException('An account with this email already exists');
      return rethrowMongoError(error);
    }
  }

  async login(dto: LoginDto): Promise<{ user: object; tokens: TokenPair }> {
    const user = await this.users.findOne({ email: dto.email.toLowerCase() })
      .select('+passwordHash +refreshTokenHash').exec();
    if (!user || !await bcrypt.compare(dto.password, user.passwordHash)) {
      throw new UnauthorizedException('Invalid email or password');
    }
    const tokens = await this.issueTokens(user);
    return { user: this.safeUser(user), tokens };
  }

  async refresh(userId: string, token: string): Promise<TokenPair> {
    const user = await this.users.findById(userId).select('+refreshTokenHash').exec();
    if (!user?.refreshTokenHash || !await bcrypt.compare(token, user.refreshTokenHash)) {
      throw new UnauthorizedException('Refresh token is invalid or has already been used');
    }
    return this.issueTokens(user);
  }

  async logout(userId: string): Promise<void> {
    await this.users.findByIdAndUpdate(userId, { $unset: { refreshTokenHash: 1 } }).exec();
  }

  private safeUser(user: UserDocument) {
    return { id: user.id, name: user.name, email: user.email, profile: user.profile, skills: user.skills };
  }
}
