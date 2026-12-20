import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { DashboardShell } from "./dashboard-shell";
import "./dashboard.css";

type WorkspaceOption = { id: string; name: string; slug: string; role: string };

export default async function DashboardLayout({ children }: Readonly<{ children: ReactNode }>) {
  if (process.env.EVENDIA_AUTH_LOGIN_ENABLED !== "true") {
    redirect("/explore?view=organizer");
  }

  // Authenticated operation can be re-enabled only through a deliberate release
  // that restores the former membership-validated server layout.
  redirect("/explore?view=organizer");
  // Keep the component signature stable for the protected dashboard shell.
  void children;
  void (null as unknown as WorkspaceOption);
}
