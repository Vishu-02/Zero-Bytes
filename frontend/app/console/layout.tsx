import type { Metadata } from "next";

import { ConsoleAuthGuard } from "@/components/auth/role-guard";
import { AppShell } from "@/components/layout/app-shell";
import { ApiHealthProvider } from "@/components/providers/api-health-provider";
import { AuthProvider } from "@/components/providers/auth-provider";
import { DemoModeProvider } from "@/components/providers/demo-mode-provider";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function ConsoleLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AuthProvider>
      <ApiHealthProvider>
        <DemoModeProvider>
          <ConsoleAuthGuard>
            <AppShell>{children}</AppShell>
          </ConsoleAuthGuard>
        </DemoModeProvider>
      </ApiHealthProvider>
    </AuthProvider>
  );
}
