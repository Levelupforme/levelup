import * as jose from 'jose';
import { jwtSecret } from '../env.ts';

export async function signUserToken(userId: string): Promise<string> {
  return new jose.SignJWT({ sub: userId })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('30d')
    .sign(jwtSecret());
}

export async function verifyUserToken(token: string): Promise<string> {
  const { payload } = await jose.jwtVerify(token, jwtSecret());
  if (!payload.sub || typeof payload.sub !== 'string') throw new Error('invalid token');
  return payload.sub;
}

export async function signOAuthState(userId: string): Promise<string> {
  return new jose.SignJWT({ sub: userId, purpose: 'google_oauth' })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('10m')
    .sign(jwtSecret());
}

export async function verifyOAuthState(state: string): Promise<string> {
  const { payload } = await jose.jwtVerify(state, jwtSecret());
  if (payload.purpose !== 'google_oauth') throw new Error('invalid oauth state');
  if (!payload.sub || typeof payload.sub !== 'string') throw new Error('invalid oauth state');
  return payload.sub;
}
