"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShieldAlert } from "lucide-react";

import { useAuth } from "@/components/providers/auth-provider";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { UserRole } from "@/lib/contracts";

export function ConsoleAuthGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { isLoading, isAuthenticated } = useAuth();

  React.useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.replace("/login");
    }
  }, [isLoading, isAuthenticated, router]);

  if (isLoading || !isAuthenticated) {
    return (
      <div className="mx-auto max-w-[1280px] space-y-6 p-8" aria-busy="true">
        <Skeleton className="h-10 w-64" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  return <>{children}</>;
}

export function RoleRouteGuard({
  allowedRole,
  children,
}: {
  allowedRole: UserRole;
  children: React.ReactNode;
}) {
  const { user } = useAuth();

  if (!user) return null;

  if (user.role !== allowedRole) {
    return (
      <Card className="mx-auto max-w-lg p-6 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-rose-200 bg-rose-50 text-rose-700">
          <ShieldAlert className="h-6 w-6" aria-hidden="true" />
        </div>
        <h2 className="mt-4 text-lg font-semibold text-foreground">
          Access restricted
        </h2>
        <p className="mt-2 text-sm text-muted">
          Your account is signed in as{" "}
          <span className="font-semibold capitalize text-foreground">
            {user.role}
          </span>
          . This section is restricted to{" "}
          <span className="font-semibold capitalize text-foreground">
            {allowedRole}
          </span>{" "}
          accounts.
        </p>
        <div className="mt-5 flex justify-center gap-3">
          <Link
            href="/console"
            className={buttonVariants({ variant: "primary", size: "md" })}
          >
            Return to dashboard
          </Link>
        </div>
      </Card>
    );
  }

  return <>{children}</>;
}
