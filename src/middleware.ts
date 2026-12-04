import { createServerClient, type CookieOptions } from '@supabase/ssr';
import createMiddleware from 'next-intl/middleware';
import { NextRequest, NextResponse } from 'next/server';

const intl = createMiddleware({
  locales: ['en', 'mm'],
  defaultLocale: 'en',
  localePrefix: 'always',
});

const TOKEN_REFRESH_BUFFER_SECONDS = 300; // Refresh token only when <5 min left

function extractLocale(pathname: string): 'en' | 'mm' {
  return pathname.startsWith('/mm') ? 'mm' : 'en';
}

export default async function middleware(request: NextRequest) {
  const response = intl(request);
  const pathname = request.nextUrl.pathname;

  // Let next-intl redirect non-localized root paths (e.g. `/` -> `/en`) before auth checks.
  if (!/^\/(en|mm)(?:\/|$)/.test(pathname)) {
    return response;
  }

  const locale = extractLocale(pathname);
  const isLogin = /^\/(en|mm)\/login(?:\/|$)/.test(pathname);

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    return response;
  }

  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (
        cookiesToSet: Array<{
          name: string;
          value: string;
          options?: CookieOptions;
        }>,
      ) => {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
      },
    },
  });

  // Fast local cookie read (0ms, no network round-trip).
  // Protected layouts, pages, and Server Actions still verify the JWT
  // server-side via `supabase.auth.getUser()` inside `requireUser()`.
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (isLogin) {
    return response;
  }

  if (!session) {
    const loginUrl = new URL(`/${locale}/login`, request.url);
    const search = request.nextUrl.search;
    loginUrl.searchParams.set('next', `${pathname}${search}`);
    const redirectResponse = NextResponse.redirect(loginUrl);
    for (const cookie of response.cookies.getAll()) {
      redirectResponse.cookies.set(cookie);
    }
    return redirectResponse;
  }

  // Only perform a remote refresh round-trip in middleware if the access token
  // is expired or expiring soon.
  const nowSeconds = Math.floor(Date.now() / 1000);
  const expiresAt = session.expires_at ?? 0;
  if (expiresAt - nowSeconds < TOKEN_REFRESH_BUFFER_SECONDS) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      const loginUrl = new URL(`/${locale}/login`, request.url);
      const search = request.nextUrl.search;
      loginUrl.searchParams.set('next', `${pathname}${search}`);
      const redirectResponse = NextResponse.redirect(loginUrl);
      for (const cookie of response.cookies.getAll()) {
        redirectResponse.cookies.set(cookie);
      }
      return redirectResponse;
    }
  }

  return response;
}

export const config = {
  matcher: ['/((?!api|_next|.*\\..*).*)'],
};
