"use client";

import { Suspense, useCallback, useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { ApiError, api } from "@/lib/client-api";
import { QueryProvider } from "@/components/providers/QueryProvider";
import { Sidebar, useQueueCounts } from "@/components/admin/shell/Sidebar";
import { BottomBar } from "@/components/admin/shell/BottomBar";
import { AppBridge } from "@/components/admin/shell/AppBridge";
import { useInAdminApp, postToApp } from "@/lib/admin/app/app-mode";
import { Header } from "@/components/admin/shell/Header";
import { Login, type TeamMember } from "@/components/admin/shell/Login";
import { SessionExpiredDialog } from "@/components/admin/shell/SessionExpiredDialog";
import { Spinner } from "@/components/admin/ui/Spinner";
import { Button } from "@/components/admin/ui/Button";
import { errorMessage, isSessionExpired } from "@/lib/admin/ui/errors";
import { toastError, SESSION_TOAST_ID } from "@/lib/admin/error-toast";
import { onSessionExpired, reportIfSessionExpired } from "@/lib/admin/session-expiry";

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
        if (e instanceof ApiError && (e.status === 401 || e.status === 403)) {
          // Signed in a moment ago: keep the page and ask for the password on top of it.
          const previous = queryClient.getQueryData<TeamMember | null>(SESSION_KEY);
          if (previous && e.status === 401) {
            reportIfSessionExpired(e);
            return previous;
          }
          return null;
        }
        throw e;
      }
    },
    staleTime: 5 * 60 * 1000,
  });
  const inApp = useInAdminApp();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [expired, setExpired] = useState(false);
  const closeSidebar = useCallback(() => setSidebarOpen(false), []);

  // Any request that comes back "signed out" (a list, a save, a refund) raises the same prompt.
  useEffect(() => {
    const raise = () => setExpired(true);
    const offSignal = onSessionExpired(raise);
    const offQueries = queryClient.getQueryCache().subscribe((event) => {
      if (event.type === "updated" && event.action.type === "error" && isSessionExpired(event.action.error)) raise();
    });
    const offMutations = queryClient.getMutationCache().subscribe((event) => {
      if (event.type === "updated" && event.action.type === "error" && isSessionExpired(event.action.error)) raise();
    });
    return () => {
      offSignal();
      offQueries();
      offMutations();
    };
  }, [queryClient]);

  useEffect(() => {
    if (!inApp || session.isPending || session.isError) return;
    const m = session.data;
    postToApp(m ? { type: "session", signedIn: true, email: m.email, name: m.name ?? null, role: m.role } : { type: "session", signedIn: false });
  }, [inApp, session.isPending, session.isError, session.data]);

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
  if (!me && inApp) return <FullScreenStatus label="Signed out" />;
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
    } catch (err) {
      // An ended session is already signed out; anything else means the cookie may still be set.
      if (!isSessionExpired(err)) {
        toastError("Couldn't sign you out", err, { state: "You're still signed in on this device." });
        setSigningOut(false);
        return;
      }
    }
    dropEverythingButSession(queryClient);
    queryClient.setQueryData(SESSION_KEY, null);
    setExpired(false);
    toast.dismiss(SESSION_TOAST_ID);
    toast.success("Signed out");
    setSigningOut(false);
  };

  const handleSignedInAgain = (member: TeamMember) => {
    const samePerson = member.id === me.id;
    // Someone else signing in on this screen starts clean; the same admin keeps everything.
    if (!samePerson) dropEverythingButSession(queryClient);
    queryClient.setQueryData(SESSION_KEY, member);
    setExpired(false);
    toast.dismiss(SESSION_TOAST_ID);
    void queryClient.invalidateQueries({ queryKey: ["admin"] });
    toast.success(samePerson ? "Signed in again" : `Signed in as ${member.name?.trim() || member.email}`, {
      description: samePerson ? "Carry on where you left off. Anything that failed while you were signed out needs one more press." : undefined,
    });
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
        {!inApp && (
          <Sidebar
            isOpen={sidebarOpen}
            onClose={closeSidebar}
            adminEmail={me.email}
            adminRole={me.role}
            onSignOut={handleSignOut}
            isSigningOut={signingOut}
          />
        )}
        <div className="flex min-w-0 flex-1 flex-col">
          <Header chromeless={inApp} />
          <main
            id="admin-main"
            tabIndex={-1}
            className={
              inApp
                ? "flex-1 px-4 pb-[calc(2rem+env(safe-area-inset-bottom))] pt-4 outline-none sm:px-6"
                : "flex-1 px-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] pt-5 outline-none sm:px-6 lg:px-8 lg:pb-8 lg:pt-6"
            }
          >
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
      {!inApp && <PhoneBar onOpenMenu={() => setSidebarOpen(true)} menuOpen={sidebarOpen} />}
      {inApp && <AppBridge onSignOut={handleSignOut} />}
      {expired && !inApp && (
        <SessionExpiredDialog email={me.email} onSignedIn={handleSignedInAgain} onSignOut={handleSignOut} signingOut={signingOut} />
      )}
    </>
  );
}

function PhoneBar({ onOpenMenu, menuOpen }: { onOpenMenu: () => void; menuOpen: boolean }) {
  const counts = useQueueCounts();
  return <BottomBar counts={counts} onOpenMenu={onOpenMenu} menuOpen={menuOpen} />;
}
