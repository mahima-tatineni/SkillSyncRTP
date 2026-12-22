import { createServerClient } from '@supabase/ssr';
import { NextResponse } from 'next/server';
import { PUBLIC_PATHS } from '@/lib/constants';
import { SUPABASE_URL, SUPABASE_ANON_KEY, isSupabaseConfigured } from './env';

const AUTH_PAGES = ['/login', '/signup'];

const isPublic = (path) =>
  PUBLIC_PATHS.includes(path) || path.startsWith('/auth/');

/** Refreshes the auth cookie on every request and guards private routes. */
export async function updateSession(request) {
  const { pathname } = request.nextUrl;

  if (!isSupabaseConfigured) {
    if (pathname === '/setup') return NextResponse.next();
    const url = request.nextUrl.clone();
    url.pathname = '/setup';
    url.search = '';
    return NextResponse.redirect(url);
  }

  let response = NextResponse.next({ request });
  const supabase = createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(list) {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  const { data: { user } } = await supabase.auth.getUser();

  if (!user && !isPublic(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    url.search = `?redirect=${encodeURIComponent(pathname + request.nextUrl.search)}`;
    return NextResponse.redirect(url);
  }
  if (user && AUTH_PAGES.includes(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = '/dashboard';
    url.search = '';
    return NextResponse.redirect(url);
  }
  return response;
}
