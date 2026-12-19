import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { DashboardShell } from "./dashboard-shell";
import "./dashboard.css";

export default async function DashboardLayout({ children }: Readonly<{ children: ReactNode }>) {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (error || !userId) redirect("/auth/sign-in");
  const { data: profile } = await supabase.from("profiles").select("display_name").eq("user_id", userId).maybeSingle();
  const accountLabel = profile?.display_name || (typeof data.claims.email === "string" ? data.claims.email : "Evendia organizer");
  return <DashboardShell accountLabel={accountLabel}>{children}</DashboardShell>;
}
