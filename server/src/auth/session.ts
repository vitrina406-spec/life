import { SignJWT, jwtVerify } from 'jose';

export interface SessionClaims { uid: string; tg: number }

export async function signSession(claims: SessionClaims, secret: string, ttlSeconds: number): Promise<string> {
  return new SignJWT({ tg: claims.tg })
    .setProtectedHeader({ alg: 'HS256' }).setSubject(claims.uid).setIssuer('life').setIssuedAt().setExpirationTime(`${ttlSeconds}s`)
    .sign(new TextEncoder().encode(secret));
}
export async function verifySession(token: string, secret: string): Promise<SessionClaims | null> {
  try {
    const { payload } = await jwtVerify(token, new TextEncoder().encode(secret), { algorithms: ['HS256'], issuer: 'life' });
    if (!payload.sub || typeof payload.tg !== 'number') return null;
    return { uid: payload.sub, tg: payload.tg };
  } catch { return null; }
}
