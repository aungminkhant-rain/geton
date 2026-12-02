import createMiddleware from 'next-intl/middleware';
import { NextRequest, NextResponse } from 'next/server';

const intl = createMiddleware({ locales: ['en', 'mm'], defaultLocale: 'en', localePrefix: 'always' });
export default async function middleware(request: NextRequest) {
  const response = intl(request);
  const pathname = request.nextUrl.pathname;
  const isPublic = /^\/(en|mm)\/login(?:\/|$)/.test(pathname);
  if (isPublic) return response;
  const hasSession = request.cookies.getAll().some((cookie) => cookie.name.startsWith('sb-') && cookie.name.endsWith('-auth-token'));
  if (!hasSession && /^\/(en|mm)(?:\/|$)/.test(pathname)) return NextResponse.redirect(new URL(`/en/login?next=${encodeURIComponent(pathname)}`, request.url));
  return response;
}
export const config = { matcher: ['/((?!api|_next|.*\\..*).*)'] };
