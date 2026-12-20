import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

function safeNextPath(value: string | null) {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return "/dashboard";
  if (value.startsWith("/auth/") && value !== "/auth/update-password") return "/dashboard";
  return value;
}

export async function GET(request: NextRequest) {
  if (process.env.EVENDIA_AUTH_LOGIN_ENABLED !== "true") {
    return NextResponse.redirect(new URL("/explore", request.url));
  }
  const code = request.nextUrl.searchParams.get("code");
  const next = safeNextPath(request.nextUrl.searchParams.get("next"));
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, request.url));
  }
  return NextResponse.redirect(new URL("/auth/sign-in?error=confirmation", request.url));
}
