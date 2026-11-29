import { randomUUID } from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';
import type { LoginRequest, RegisterRequest } from '../../../../shared/schemas/validation';
import type { Session } from '../../../../shared/types/api';
import type { User } from '../../../../shared/types/entities';
import { ConflictError, NotFoundError, UnauthorizedError } from '../../errors/errorTypes';
import { hashPassword, verifyPassword } from '../../utils/password';
import { toPublicUser } from '../../utils/toPublicUser';
import { isUuid } from '../../utils/uuid';
import type { IAuthService } from '../interfaces/IAuthService';
import type { UserRepository } from '../repositories/UserRepository';

export interface JwtSettings {
  secret: string;
  issuer: string;
  audience: string;
  ttlSeconds: number;
}

const MIN_SECRET_LENGTH = 32;
const ALGORITHM = 'HS256';
let dummyHash: Promise<string> | null = null;

export class JwtAuthService implements IAuthService {
  private readonly key: Uint8Array;

  constructor(
    private readonly users: UserRepository,
    private readonly settings: JwtSettings,
  ) {
    if (settings.secret.length < MIN_SECRET_LENGTH) {
      throw new Error(`JWT_SECRET must be at least ${MIN_SECRET_LENGTH} characters`);
    }
    this.key = new TextEncoder().encode(settings.secret);
  }

  async createAccount(input: RegisterRequest): Promise<User> {
    if (await this.users.findByEmail(input.email)) {
      throw new ConflictError('An account with this email already exists');
    }
    const created = await this.users.create({
      id: randomUUID(),
      email: input.email,
      displayName: input.displayName ?? input.email.split('@')[0],
      passwordHash: await hashPassword(input.password),
    });
    return toPublicUser(created);
  }

  async login(credentials: LoginRequest): Promise<Session> {
    const user = await this.users.findByEmail(credentials.email);
    // Hash against a dummy when the user is unknown so timing does not reveal which emails exist.
    const stored = user?.passwordHash ?? (await (dummyHash ??= hashPassword(randomUUID())));
    const valid = await verifyPassword(credentials.password, stored);
    if (!user || !valid) throw new UnauthorizedError('Invalid email or password');
    return { user: toPublicUser(user), token: await this.issueToken(user.id) };
  }

  async authenticate(authorizationHeader: string | null): Promise<string> {
    const match = /^Bearer\s+(\S+)$/i.exec(authorizationHeader ?? '');
    if (!match) throw new UnauthorizedError();
    try {
      const { payload } = await jwtVerify(match[1], this.key, {
        algorithms: [ALGORITHM],
        issuer: this.settings.issuer,
        audience: this.settings.audience,
        requiredClaims: ['sub', 'exp'],
      });
      if (!payload.sub || !isUuid(payload.sub)) throw new UnauthorizedError('Invalid token');
      return payload.sub;
    } catch (error) {
      if (error instanceof UnauthorizedError) throw error;
      throw new UnauthorizedError('Invalid or expired token');
    }
  }

  async getCurrentUser(userId: string): Promise<User> {
    const user = await this.users.findById(userId);
    if (!user) throw new NotFoundError('User', userId);
    return toPublicUser(user);
  }

  private issueToken(userId: string): Promise<string> {
    const now = Math.floor(Date.now() / 1000);
    return new SignJWT({})
      .setProtectedHeader({ alg: ALGORITHM })
      .setSubject(userId)
      .setIssuer(this.settings.issuer)
      .setAudience(this.settings.audience)
      .setIssuedAt(now)
      .setExpirationTime(now + this.settings.ttlSeconds)
      .sign(this.key);
  }
}
