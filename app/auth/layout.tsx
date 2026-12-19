import type { ReactNode } from "react";
import "../dashboard/dashboard.css";
export default function AuthLayout({ children }: Readonly<{ children: ReactNode }>) {
  return children;
}
