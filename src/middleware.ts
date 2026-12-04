import { createServerClient, type CookieOptions } from '@supabase/ssr';
import createMiddleware from 'next-intl/middleware';
import { NextRequest, NextResponse } from 'next/server';

const intl = createMiddleware({
  locales: ['en', 'mm'],
  defaultLocale: 'en',
  localePrefix: 'always',
});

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

  // Refresh the Supabase auth session on every request so expired access tokens
  // stay valid across Server Components (which cannot write cookies directly).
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

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (isLogin) {
    return response;
  }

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

  return response;
}

export const config = {
  matcher: ['/((?!api|_next|.*\\..*).*)'],
};
