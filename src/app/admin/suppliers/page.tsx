"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/client-api";
import { PageHeader } from "@/components/admin/ui/PageHeader";
import { DataTable, type Column } from "@/components/admin/ui/DataTable";
import { EmptyState } from "@/components/admin/ui/EmptyState";
import { Badge } from "@/components/admin/ui/Badge";
import { Button } from "@/components/admin/ui/Button";
import { Callout } from "@/components/admin/ui/Callout";
import { SupplierDrawer, type SupplierRow } from "@/components/admin/suppliers/SupplierDrawer";
import { KIND_LABEL } from "@/lib/admin/suppliers";

const KEY = ["admin", "suppliers"] as const;

/** Hotels, transport, guides and other partners, with how to reach them. */
export default function SuppliersPage() {
  const qc = useQueryClient();
  const query = useQuery({ queryKey: KEY, queryFn: () => api<{ ready: boolean; suppliers: SupplierRow[] }>("/api/admin/suppliers/") });
  const [open, setOpen] = useState<SupplierRow | "new" | null>(null);
  const ready = query.data?.ready !== false;

  const columns: Column<SupplierRow>[] = [
    { key: "name", header: "Supplier", render: (s) => <span className="font-medium text-stone-900">{s.name}</span> },
    { key: "kind", header: "Kind", render: (s) => <Badge tone="neutral">{KIND_LABEL[s.kind]}</Badge> },
    { key: "city", header: "City", hideBelow: "md", render: (s) => <span className="text-stone-600">{s.city ?? "—"}</span> },
    { key: "contact", header: "Contact", hideBelow: "sm", render: (s) => <span className="text-stone-600">{[s.contactName, s.phone].filter(Boolean).join(" · ") || "—"}</span> },
    { key: "costs", header: "Trip costs", align: "right", hideBelow: "lg", render: (s) => <span className="tabular-nums text-stone-600">{s._count?.costs ?? 0}</span> },
  ];

  return (
    <>
      <PageHeader
        title="Suppliers"
        count={query.data?.suppliers.length}
        actions={ready ? <Button variant="primary" icon="plus" onClick={() => setOpen("new")}>Add supplier</Button> : null}
      />
      {!ready ? <Callout tone="warning">Suppliers start once docs/db/2026-12-30-add-suppliers.sql has run in Supabase.</Callout> : null}
      <DataTable
        label="Suppliers"
        columns={columns}
        rows={query.data?.suppliers}
        getRowKey={(s) => s.id}
        isLoading={query.isLoading}
        isFetching={query.isFetching}
        error={query.error}
        onRetry={() => query.refetch()}
        onRowClick={(s) => setOpen(s)}
        rowLabel={(s) => `Open ${s.name}`}
        empty={<EmptyState title="No suppliers yet" description="Add the stays, drivers and guides you book, so trip costs can name them." />}
        phoneRow={(s) => ({ title: s.name, sub: [KIND_LABEL[s.kind], s.city, s.phone].filter(Boolean).join(" · ") })}
      />
      <SupplierDrawer
        open={open !== null}
        supplier={open === "new" ? null : open}
        onClose={() => setOpen(null)}
        onSaved={() => void qc.invalidateQueries({ queryKey: KEY })}
      />
    </>
  );
}
