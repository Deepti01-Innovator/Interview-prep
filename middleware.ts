import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

const APP = ['/pipeline', '/jobs', '/mock', '/coding', '/dashboard', '/network', '/interview', '/stories', '/questions', '/resume', '/billing', '/profile', '/welcome'];

// Sign-up flow, enforced on every page:
//   1. not signed in            -> /login   (Google or Apple)
//   2. signed in, not paying    -> /billing (one plan, $200 a month)
//   3. paying, no domain chosen -> /welcome (choose your domain)
//   4. then the dashboard, set up for that domain
export async function middleware(req: NextRequest) {
  let res = NextResponse.next({ request: req });
  const sb = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => req.cookies.getAll(),
        setAll: (list) => {
          list.forEach(({ name, value }) => req.cookies.set(name, value));
          res = NextResponse.next({ request: req });
          list.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
        },
      },
    }
  );
  const { data: { user } } = await sb.auth.getUser();
  const p = req.nextUrl.pathname;
  if (!APP.some((x) => p.startsWith(x))) return res;

  const to = (path: string) => {
    const url = req.nextUrl.clone();
    url.pathname = path;
    url.search = '';
    if (path === '/login') url.searchParams.set('next', p);
    const r = NextResponse.redirect(url);
    res.cookies.getAll().forEach((c) => r.cookies.set(c));
    return r;
  };

  if (!user) return to('/login');

  const [{ data: active }, { data: prof }] = await Promise.all([
    sb.rpc('is_active', { uid: user.id }),
    sb.from('profiles').select('function_group').eq('id', user.id).single(),
  ]);
  if (!active && !p.startsWith('/billing')) return to('/billing');
  if (active && !prof?.function_group && !p.startsWith('/welcome') && !p.startsWith('/billing')) return to('/welcome');
  if (active && prof?.function_group && p.startsWith('/welcome')) return to('/dashboard');
  return res;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|api/).*)'],
};
