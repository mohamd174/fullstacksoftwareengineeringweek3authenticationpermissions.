# Weekly Assignment — Sign-In and Permissions

This is the Week 3 authentication and authorization update built on the supplied Week 2 Core Data Layer archive (NestJS + Mongoose).

## Included
- `User.passwordHash` and `User.refreshTokenHash` are persisted with `select: false`.
- `AuthModule`: register, login, refresh-token rotation, and logout.
- 15-minute access JWT returned in the JSON response.
- 7-day refresh JWT stored only in an `httpOnly` cookie scoped to `/api/auth`.
- `JwtStrategy`, global `JwtAuthGuard`, `@Public()`, and `@CurrentUser()`.
- Community creation uses the signed-in user's `sub`; no client-supplied creator `userId`.
- `PATCH /api/communities/:id` is restricted to community `ADMIN` memberships.
- Existing `POST /api/communities/:id/members` keeps `userId` as the *target member* to add, not the acting user.

## Install required packages

In the root of your existing NestJS application:

```bash
npm install @nestjs/config @nestjs/jwt @nestjs/passport passport passport-jwt bcrypt cookie-parser
npm install -D @types/passport-jwt @types/bcrypt @types/cookie-parser
```

The Week 2 dependencies are also required:

```bash
npm install @nestjs/mongoose mongoose class-validator class-transformer
```

## Integrate into the existing app

1. Copy `src/core` into your NestJS `src/core` folder (or merge the files if you already have Week 2).
2. In `AppModule`, import `ConfigModule.forRoot({ isGlobal: true })`, `MongooseModule.forRoot(process.env.MONGODB_URI!)`, `AuthModule`, `UsersModule`, and `CommunitiesModule`. `AuthModule` registers the global JWT guard through `APP_GUARD`.
3. In `main.ts`, register cookie parsing before routes and enable validation:

```ts
import * as cookieParser from 'cookie-parser';
import { ValidationPipe } from '@nestjs/common';

app.use(cookieParser());
app.useGlobalPipes(new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
}));
```

4. Add the values from `.env.example` to your local `.env`. Use two different, high-entropy secrets. Never commit `.env`.
5. Ensure `tsconfig.json` has `experimentalDecorators` and `emitDecoratorMetadata` enabled.

## API

Base URL: `http://localhost:3000`

### Register (public)

```http
POST /api/auth/register
Content-Type: application/json

{
  "name": "Amina Hassan",
  "email": "amina@example.com",
  "password": "a-long-password"
}
```

Response includes `accessToken` and a `Set-Cookie` header for the refresh token. The refresh token is not included in JSON.

### Login (public)

```http
POST /api/auth/login
Content-Type: application/json

{ "email": "amina@example.com", "password": "a-long-password" }
```

### Refresh (public; sends refresh cookie)

```http
POST /api/auth/refresh
```

The cookie is rotated each time. Reusing an older refresh cookie is rejected.

### Logout (requires bearer access token)

```http
POST /api/auth/logout
Authorization: Bearer ACCESS_TOKEN
```

### Create community (requires bearer access token)

```http
POST /api/communities
Authorization: Bearer ACCESS_TOKEN
Content-Type: application/json

{
  "name": "Tech Learners",
  "description": "A community for people learning technology",
  "type": "Education"
}
```

The server takes `createdBy` from the authenticated user's JWT subject and creates that user's ADMIN membership. Do not send `userId` or `createdBy` in the body.

### Edit community (ADMIN only)

```http
PATCH /api/communities/COMMUNITY_ID
Authorization: Bearer ADMIN_ACCESS_TOKEN
Content-Type: application/json

{ "description": "Updated community description" }
```

A member without the ADMIN role receives `403 Forbidden`.

### Add a member

```http
POST /api/communities/COMMUNITY_ID/members
Authorization: Bearer ACCESS_TOKEN
Content-Type: application/json

{ "userId": "TARGET_USER_ID" }
```

Here `userId` identifies the person being added. The acting user is always taken from the access token for authorization-sensitive operations.

## Important implementation notes
- All routes require a valid access JWT unless explicitly marked with `@Public()`.
- The refresh endpoint decodes the token subject only to locate the stored hash; it then compares the complete presented token against the bcrypt hash before issuing a new pair. Invalid, expired, or replayed tokens cannot refresh successfully because the stored token hash changes on rotation.
- For browser clients, send credentials on login/refresh requests (`credentials: 'include'`) so the refresh cookie is stored and sent.
- In production, serve over HTTPS so the refresh cookie's `secure` flag is enabled. Configure CORS with an explicit trusted origin and `credentials: true` if the frontend is on another origin. Do not use wildcard origins with credentials.
- Passwords and refresh tokens are hashed with bcrypt cost factor 12. Never log either value.
- The `@CommunityRoles()` decorator and `CommunityRolesGuard` can be reused for additional community-level routes.
