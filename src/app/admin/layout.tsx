"use client";

import { Suspense, useCallback, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { useSession, logout } from "@/lib/scout-session";
import { QueryProvider } from "@/components/providers/QueryProvider";
import { Sidebar } from "@/components/admin/shell/Sidebar";
import { Header } from "@/components/admin/shell/Header";
import { Login } from "@/components/admin/shell/Login";
import { Spinner } from "@/components/admin/ui/Spinner";
import { errorMessage } from "@/lib/admin/ui/errors";

function FullScreenStatus({ label }: { label: string }) {
  return (
    <div
      role="status"
      className="oxd-admin flex min-h-dvh flex-col items-center justify-center gap-3 bg-[#f6f5f3] font-[family-name:var(--font-sans)]"
    >
      <Spinner size={22} className="text-brand-crimson" />
      <p className="text-[13px] text-stone-500">{label}</p>
    </div>
  );
}

export default function AdminLayout({ children }: { children: ReactNode }) {
  const { me, refresh } = useSession();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const closeSidebar = useCallback(() => setSidebarOpen(false), []);

  if (me === undefined) return <FullScreenStatus label="Checking your session…" />;

  if (!me || (me.role !== "ADMIN" && me.role !== "SUPER_ADMIN")) {
    return <Login signedInEmail={me?.email} onLoginSuccess={refresh} />;
  }

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await logout();
      toast.success("Signed out");
    } catch (err) {
      toast.error("Sign-out failed", { description: errorMessage(err) });
    } finally {
      refresh();
      setSigningOut(false);
    }
  };

  return (
    <QueryProvider>
      <div className="oxd-admin flex min-h-dvh bg-[#f6f5f3] font-[family-name:var(--font-sans)] text-stone-900">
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
          <main id="admin-main" tabIndex={-1} className="flex-1 px-4 py-6 outline-none sm:px-6 lg:px-8 lg:py-8">
            <div className="mx-auto max-w-[1400px] space-y-6">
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
    </QueryProvider>
  );
}
