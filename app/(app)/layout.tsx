import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { AppShell } from "@/src/components/layout/AppShell";
import { getServerSession } from "@/src/modules/auth/cookie";

export default async function ProtectedAppLayout({ children }: { children: ReactNode }) {
  const session = await getServerSession();
  if (!session) {
    redirect("/login");
  }
  return <AppShell user={session.user}>{children}</AppShell>;
}
