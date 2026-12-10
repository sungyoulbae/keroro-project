import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { isPublicPath } from "@/lib/access";
import { supabaseEnv } from "@/lib/supabase/env";

// 로그인하지 않았을 때만 쓰는 화면. 로그인한 사람은 메인 화면으로 보낸다.
const AUTH_PATHS = ["/login", "/signup"];

// 요청마다 Supabase 세션을 갱신하고, 로그인이 필요한 화면에 로그인하지 않고 오면 로그인 화면으로 보낸다.
export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });
  const { url, publishableKey } = supabaseEnv();

  const supabase = createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
        Object.entries(headers).forEach(([key, value]) =>
          supabaseResponse.headers.set(key, value)
        );
      },
    },
  });

  // createServerClient와 getClaims 사이에 다른 코드를 두지 않는다.
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims?.sub);
  const path = request.nextUrl.pathname;
  const isAuthPage = AUTH_PATHS.some((p) => path === p || path.startsWith(`${p}/`));

  if (!signedIn && !isAuthPage && !isPublicPath(path)) {
    return withSessionCookies(supabaseResponse, redirectTo(request, "/login"));
  }
  if (signedIn && isAuthPage) {
    return withSessionCookies(supabaseResponse, redirectTo(request, "/"));
  }
  return supabaseResponse;
}

function redirectTo(request: NextRequest, pathname: string) {
  const target = request.nextUrl.clone();
  target.pathname = pathname;
  target.search = "";
  return NextResponse.redirect(target);
}

// 갱신된 세션 쿠키와 캐시 헤더를 새 응답으로 옮긴다.
function withSessionCookies(from: NextResponse, to: NextResponse) {
  from.cookies.getAll().forEach((cookie) => to.cookies.set(cookie));
  for (const header of ["cache-control", "expires", "pragma"]) {
    const value = from.headers.get(header);
    if (value) to.headers.set(header, value);
  }
  return to;
}
