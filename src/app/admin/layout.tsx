import type { ReactNode } from "react";
import { AdminSession } from "@/components/admin-session";
export const metadata = { title: "Administración", robots: { index: false, follow: false } };
export default function Layout({ children }: { children: ReactNode }) {
  return <AdminSession>{children}</AdminSession>;
}
