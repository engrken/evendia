
import type { ReactNode } from "react";
import { DashboardShell } from "./dashboard-shell";
import "./dashboard.css";

export default function DashboardLayout({ children }: Readonly<{ children: ReactNode }>) {
  return <DashboardShell>{children}</DashboardShell>;
}
