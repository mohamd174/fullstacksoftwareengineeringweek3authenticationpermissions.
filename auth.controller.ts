import { Body, Controller, Post, Req, Res, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Request, Response } from 'express';
import { CurrentUser, AuthenticatedUser } from '../common/auth/current-user.decorator';
import { Public } from '../common/auth/public.decorator';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

@Controller('api/auth')
export class AuthController {
  constructor(private readonly auth: AuthService, private readonly config: ConfigService) {}
  private cookieOptions() {
    return {
      httpOnly: true, secure: this.config.get('NODE_ENV') === 'production',
      sameSite: 'strict' as const, path: '/api/auth', maxAge: 7 * 24 * 60 * 60 * 1000,
    };
  }
  private sendTokens(res: Response, tokens: { accessToken: string; refreshToken: string }) {
    res.cookie('refreshToken', tokens.refreshToken, this.cookieOptions());
    return { accessToken: tokens.accessToken };
  }
  @Public()
  @Post('register')
  async register(@Body() dto: RegisterDto, @Res({ passthrough: true }) res: Response) {
    const result = await this.auth.register(dto);
    return { user: result.user, ...this.sendTokens(res, result.tokens) };
  }
  @Public()
  @Post('login')
  async login(@Body() dto: LoginDto, @Res({ passthrough: true }) res: Response) {
    const result = await this.auth.login(dto);
    return { user: result.user, ...this.sendTokens(res, result.tokens) };
  }
  @Public()
  @Post('refresh')
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const token = req.cookies?.refreshToken;
    if (!token) throw new UnauthorizedException('Refresh cookie is missing');
    // Decode only to obtain the subject; AuthService verifies the signature-independent stored hash.
    const parts = token.split('.');
    if (parts.length !== 3) throw new UnauthorizedException('Refresh token is invalid');
    let payload: { sub?: string };
    try { payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')); }
    catch { throw new UnauthorizedException('Refresh token is invalid'); }
    if (!payload.sub) throw new UnauthorizedException('Refresh token is invalid');
    const tokens = await this.auth.refresh(payload.sub, token);
    return this.sendTokens(res, tokens);
  }
  @Post('logout')
  async logout(@CurrentUser() user: AuthenticatedUser, @Res({ passthrough: true }) res: Response) {
    await this.auth.logout(user.sub);
    res.clearCookie('refreshToken', { httpOnly: true, secure: this.config.get('NODE_ENV') === 'production', sameSite: 'strict', path: '/api/auth' });
    return { message: 'Logged out successfully' };
  }
}
