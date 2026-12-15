"use client";

import { Suspense, useCallback, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { ApiError, api } from "@/lib/client-api";
import { QueryProvider } from "@/components/providers/QueryProvider";
import { Sidebar } from "@/components/admin/shell/Sidebar";
import { Header } from "@/components/admin/shell/Header";
import { Login } from "@/components/admin/shell/Login";
import { Spinner } from "@/components/admin/ui/Spinner";
import { Button } from "@/components/admin/ui/Button";
import { errorMessage } from "@/lib/admin/ui/errors";

function FullScreenStatus({ label }: { label: string }) {
  return (
    <div
      role="status"
      className="oxd-admin flex min-h-dvh flex-col items-center justify-center gap-3 bg-crm-canvas font-[family-name:var(--font-sans)]"
    >
      <Spinner size={22} className="text-brand-crimson" />
      <p className="text-[13px] text-stone-500">{label}</p>
    </div>
  );
}

type TeamMember = { id: string; email: string; name: string | null; role: "ADMIN" | "SUPER_ADMIN" };

const SESSION_KEY = ["admin-session"] as const;

function dropEverythingButSession(queryClient: QueryClient) {
  queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== SESSION_KEY[0] });
  queryClient.getMutationCache().clear();
}

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <QueryProvider>
      <AdminShell>{children}</AdminShell>
    </QueryProvider>
  );
}

/** The CRM's own session. A customer sign-in on the site is never read here. */
function AdminShell({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const session = useQuery({
    queryKey: SESSION_KEY,
    queryFn: async () => {
      try {
        return await api<TeamMember>("/api/admin/auth/me");
      } catch (e) {
        if (e instanceof ApiError && (e.status === 401 || e.status === 403)) return null;
        throw e;
      }
    },
    staleTime: 5 * 60 * 1000,
  });
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const closeSidebar = useCallback(() => setSidebarOpen(false), []);

  if (session.isPending) return <FullScreenStatus label="Checking your session…" />;

  if (session.isError) {
    return (
      <div role="alert" className="oxd-admin flex min-h-dvh flex-col items-center justify-center gap-3 bg-crm-canvas p-4 text-center font-[family-name:var(--font-sans)]">
        <p className="text-[14px] font-medium text-stone-900">We couldn&rsquo;t check your session.</p>
        <p className="text-[13px] text-stone-600">{errorMessage(session.error)}</p>
        <Button variant="secondary" loading={session.isFetching} onClick={() => session.refetch()}>
          Try again
        </Button>
      </div>
    );
  }

  const me = session.data;
  if (!me) {
    return (
      <Login
        onLoginSuccess={(member) => {
          // Nothing cached under a previous sign-in carries over. The session entry
          // itself must stay in the cache: this screen is subscribed to it, and
          // updating it in place is what swaps the sign-in for the dashboard.
          dropEverythingButSession(queryClient);
          queryClient.setQueryData(SESSION_KEY, member);
        }}
      />
    );
  }

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await api("/api/admin/auth/logout", { method: "POST" });
      dropEverythingButSession(queryClient);
      queryClient.setQueryData(SESSION_KEY, null);
      toast.success("Signed out");
    } catch (err) {
      toast.error("Sign-out failed", { description: errorMessage(err) });
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <>
      <div className="oxd-admin flex min-h-dvh bg-crm-canvas font-[family-name:var(--font-sans)] text-stone-900">
        <a
          href="#admin-main"
          className="sr-only z-[80] rounded-lg bg-white px-3 py-2 text-[13px] font-medium shadow focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
        >
          Skip to content
        </a>
        <Sidebar
          isOpen={sidebarOpen}
          onClose={closeSidebar}
          adminEmail={me.email}
          adminRole={me.role}
          onSignOut={handleSignOut}
          isSigningOut={signingOut}
        />
        <div className="flex min-w-0 flex-1 flex-col">
          <Header onOpenSidebar={() => setSidebarOpen(true)} />
          <main id="admin-main" tabIndex={-1} className="flex-1 px-4 pb-8 pt-5 outline-none sm:px-6 lg:px-8 lg:pt-6">
            <div className="mx-auto max-w-[1400px] space-y-5">
              <Suspense
                fallback={
                  <div className="flex justify-center py-20">
                    <Spinner size={22} className="text-brand-crimson" />
                  </div>
                }
              >
                {children}
              </Suspense>
            </div>
          </main>
        </div>
      </div>
    </>
  );
}
