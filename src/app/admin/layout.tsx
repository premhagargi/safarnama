"use client";

import React, { useState } from "react";
import { useSession, logout } from "@/lib/scout-session";
import { CrmSidebar } from "@/components/admin/crm/CrmSidebar";
import { CrmHeader } from "@/components/admin/crm/CrmHeader";
import { CrmLogin } from "@/components/admin/crm/CrmLogin";
import { QueryProvider } from "@/components/providers/QueryProvider";
import { Spinner } from "@/components/ui/Spinner";
import { Toaster, toast } from "sonner";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { me, refresh } = useSession();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  // Still verifying authentication session
  if (me === undefined) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 gap-3">
        <Spinner size={26} className="text-indigo-600" />
        <p className="font-[family-name:var(--font-mono)] text-xs uppercase tracking-wider text-slate-500">
          Authenticating session…
        </p>
      </div>
    );
  }

  // Not logged in or lacking ADMIN permissions
  if (!me || (me.role !== "ADMIN" && me.role !== "SUPER_ADMIN")) {
    return <CrmLogin signedInEmail={me?.email} onLoginSuccess={refresh} />;
  }

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await logout();
      toast.success("Signed Out", { description: "Admin session ended securely." });
    } finally {
      refresh();
      setSigningOut(false);
    }
  };

  return (
    <QueryProvider>
      <div className="flex min-h-screen bg-slate-50 text-slate-900 font-[family-name:var(--font-sans)]">
        {/* Collapsible / Responsive Desktop & Mobile Sidebar */}
        <CrmSidebar
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          adminEmail={me.email}
          adminRole={me.role}
          onSignOut={handleSignOut}
          isSigningOut={signingOut}
        />

        {/* Main Content Area */}
        <div className="flex flex-1 flex-col overflow-hidden min-w-0">
          <CrmHeader
            onOpenSidebar={() => setSidebarOpen(true)}
            onRefreshSession={refresh}
          />

          <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
            <div className="mx-auto max-w-7xl space-y-6">{children}</div>
          </main>
        </div>

        <Toaster
          position="top-right"
          richColors
          closeButton
          expand={false}
          theme="light"
          toastOptions={{
            style: {
              fontFamily: "'Inter Variable', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
              borderRadius: "0.75rem",
              fontSize: "0.84rem",
              fontWeight: 500,
              boxShadow: "0 10px 25px -5px rgba(15, 23, 42, 0.12), 0 8px 10px -6px rgba(15, 23, 42, 0.08)",
            },
            className: "onex-inter-toast",
          }}
        />
      </div>
    </QueryProvider>
  );
}
