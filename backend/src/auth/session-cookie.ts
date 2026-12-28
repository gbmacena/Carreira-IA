import { CookieOptions, Request, Response } from 'express';
import { APP_CONFIG } from '../shared/config/app.config';

export const SESSION_COOKIE = 'carreira_sessao';

const options = (): CookieOptions => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/',
});

export function readSessionCookie(request: Request): string | undefined {
  const pairs = (request.headers.cookie ?? '').split(/;\s*/);
  const found = pairs.find((pair) => pair.startsWith(`${SESSION_COOKIE}=`));
  return found?.slice(SESSION_COOKIE.length + 1);
}

export const setSessionCookie = (response: Response, token: string) =>
  response.cookie(SESSION_COOKIE, token, {
    ...options(),
    maxAge: APP_CONFIG.JWT_REFRESH_EXPIRATION_MS,
  });

export const clearSessionCookie = (response: Response) =>
  response.clearCookie(SESSION_COOKIE, options());
