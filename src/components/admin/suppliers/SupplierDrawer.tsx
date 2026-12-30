"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/client-api";
import { Drawer } from "@/components/admin/ui/Drawer";
import { Field, Input, Select, Textarea } from "@/components/admin/ui/Field";
import { Button } from "@/components/admin/ui/Button";
import { KIND_LABEL, SUPPLIER_KINDS, type SupplierKind } from "@/lib/admin/suppliers";

export type SupplierRow = {
  id: string;
  name: string;
  kind: SupplierKind;
  contactName: string | null;
  phone: string | null;
  email: string | null;
  city: string | null;
  gstin: string | null;
  notes: string | null;
  archivedAt: string | null;
  _count?: { costs: number };
};

type Form = { name: string; kind: SupplierKind; contactName: string; phone: string; email: string; city: string; gstin: string; notes: string };
const EMPTY: Form = { name: "", kind: "HOTEL", contactName: "", phone: "", email: "", city: "", gstin: "", notes: "" };

function formOf(s: SupplierRow | null): Form {
  if (!s) return EMPTY;
  return {
    name: s.name,
    kind: s.kind,
    contactName: s.contactName ?? "",
    phone: s.phone ?? "",
    email: s.email ?? "",
    city: s.city ?? "",
    gstin: s.gstin ?? "",
    notes: s.notes ?? "",
  };
}

/** Add or edit one supplier. One form, saved on one press. */
export function SupplierDrawer({
  open,
  supplier,
  onClose,
  onSaved,
}: {
  open: boolean;
  supplier: SupplierRow | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [form, setForm] = useState<Form>(EMPTY);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setProblem(null);
    setForm(formOf(supplier));
  }, [open, supplier]);

  const set = (k: keyof Form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const save = async () => {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    try {
      await api(supplier ? `/api/admin/suppliers/${supplier.id}` : "/api/admin/suppliers", { method: supplier ? "PATCH" : "POST", body: form });
      toast.success(supplier ? `${form.name} saved` : `${form.name} added`);
      onSaved();
      onClose();
    } catch (e) {
      setProblem(e instanceof ApiError ? e.message : "Couldn't save. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const archive = async () => {
    if (!supplier || busy) return;
    setBusy(true);
    try {
      await api(`/api/admin/suppliers/${supplier.id}`, { method: "PATCH", body: { archived: !supplier.archivedAt } });
      toast.success(supplier.archivedAt ? `${supplier.name} is back in the list` : `${supplier.name} archived`);
      onSaved();
      onClose();
    } catch (e) {
      setProblem(e instanceof ApiError ? e.message : "Couldn't change it. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={supplier ? supplier.name : "Add a supplier"}
      footer={
        <div className="flex items-center justify-between gap-3">
          {supplier ? (
            <Button variant="ghost" onClick={archive} disabled={busy}>
              {supplier.archivedAt ? "Bring back" : "Archive"}
            </Button>
          ) : (
            <span />
          )}
          <Button variant="primary" loading={busy} onClick={save}>
            {supplier ? "Save" : "Add supplier"}
          </Button>
        </div>
      }
    >
      <form
        className="grid gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <Field label="Name">{(p) => <Input {...p} value={form.name} onChange={set("name")} autoComplete="off" />}</Field>
        <Field label="Kind">
          {(p) => (
            <Select {...p} value={form.kind} onChange={set("kind")}>
              {SUPPLIER_KINDS.map((k) => (
                <option key={k} value={k}>
                  {KIND_LABEL[k]}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Contact person" optional>
            {(p) => <Input {...p} value={form.contactName} onChange={set("contactName")} />}
          </Field>
          <Field label="City" optional>
            {(p) => <Input {...p} value={form.city} onChange={set("city")} />}
          </Field>
          <Field label="Phone" optional>
            {(p) => <Input {...p} type="tel" value={form.phone} onChange={set("phone")} />}
          </Field>
          <Field label="Email" optional>
            {(p) => <Input {...p} type="email" value={form.email} onChange={set("email")} />}
          </Field>
        </div>
        <Field label="GSTIN" optional hint="For input tax on their invoices.">
          {(p) => <Input {...p} value={form.gstin} onChange={set("gstin")} />}
        </Field>
        <Field label="Notes" optional>
          {(p) => <Textarea {...p} rows={4} value={form.notes} onChange={set("notes")} />}
        </Field>
        {problem ? (
          <p role="alert" className="text-[13px] font-medium text-red-700">
            {problem}
          </p>
        ) : null}
      </form>
    </Drawer>
  );
}
