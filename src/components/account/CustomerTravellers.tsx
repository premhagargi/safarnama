"use client";

import React, { useState } from "react";
import { SavedTravellerItem } from "./types";
import { api, ApiError } from "@/lib/client-api";
import { toast } from "sonner";
import { Spinner } from "@/components/ui/Spinner";
import { Modal, ModalFooter } from "@/components/ui/Modal";

interface CustomerTravellersProps {
  travellers: SavedTravellerItem[];
  isLoading: boolean;
  onRefresh: () => void;
}

export function CustomerTravellers({ travellers, isLoading, onRefresh }: CustomerTravellersProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTraveller, setEditingTraveller] = useState<SavedTravellerItem | null>(null);

  // Form states
  const [fullName, setFullName] = useState("");
  const [relationship, setRelationship] = useState("SELF");
  const [gender, setGender] = useState("MALE");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [dietary, setDietary] = useState("Standard");
  const [idType, setIdType] = useState("AADHAAR");
  const [idNumber, setIdNumber] = useState("");
  const [isLead, setIsLead] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const openAddModal = () => {
    setEditingTraveller(null);
    setFullName("");
    setRelationship(travellers.length === 0 ? "SELF" : "FRIEND");
    setGender("MALE");
    setDateOfBirth("");
    setPhone("");
    setEmail("");
    setDietary("Standard");
    setIdType("AADHAAR");
    setIdNumber("");
    setIsLead(travellers.length === 0);
    setModalOpen(true);
  };

  const openEditModal = (t: SavedTravellerItem) => {
    setEditingTraveller(t);
    setFullName(t.fullName);
    setRelationship(t.relationship || "FRIEND");
    setGender(t.gender || "MALE");
    setDateOfBirth(t.dateOfBirth || "");
    setPhone(t.phone || "");
    setEmail(t.email || "");
    setDietary(t.dietary || "Standard");
    setIdType(t.idType || "AADHAAR");
    setIdNumber(t.idNumber || "");
    setIsLead(t.isLead);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || fullName.trim().length < 2) {
      toast.error("Please enter a valid full name");
      return;
    }

    setIsSaving(true);
    try {
      if (editingTraveller) {
        await api(`/api/user/travellers/${editingTraveller.id}`, {
          method: "PATCH",
          body: {
            fullName: fullName.trim(),
            relationship,
            gender,
            dateOfBirth: dateOfBirth.trim() || null,
            phone: phone.trim() || null,
            email: email.trim().toLowerCase() || null,
            dietary,
            idType: idType || null,
            idNumber: idNumber.trim() || null,
            isLead,
          },
        });
        toast.success("Traveller Updated", { description: `${fullName} details updated successfully.` });
      } else {
        await api("/api/user/travellers", {
          method: "POST",
          body: {
            fullName: fullName.trim(),
            relationship,
            gender,
            dateOfBirth: dateOfBirth.trim() || null,
            phone: phone.trim() || null,
            email: email.trim().toLowerCase() || null,
            dietary,
            idType: idType || null,
            idNumber: idNumber.trim() || null,
            isLead,
          },
        });
        toast.success("Co-Traveller Added", { description: `${fullName} saved for future bookings.` });
      }
      setModalOpen(false);
      onRefresh();
    } catch (err) {
      toast.error("Failed to Save", {
        description: err instanceof ApiError ? err.message : "Something went wrong.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!window.confirm(`Remove ${name} from your saved co-travellers?`)) return;
    try {
      await api(`/api/user/travellers/${id}`, { method: "DELETE" });
      toast.success("Traveller Removed", { description: `${name} has been removed.` });
      onRefresh();
    } catch (err) {
      toast.error("Delete Failed", {
        description: err instanceof ApiError ? err.message : "Could not remove traveller.",
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200/80">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            Saved Co-Travellers
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Save family & travel companions once. Pre-fills passenger manifests automatically during checkout.
          </p>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center gap-2 rounded-full bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 transition-colors cursor-pointer"
        >
          <span>+ Add New Co-Traveller</span>
        </button>
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-20 gap-3 rounded-3xl border border-dashed border-slate-200 bg-white">
          <Spinner size={24} className="text-indigo-600" />
          <p className="text-xs text-slate-500 font-medium">Loading saved travellers…</p>
        </div>
      ) : travellers.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 px-4 text-center rounded-3xl border border-slate-200 bg-white p-8 shadow-xs">
          <div className="h-12 w-12 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 mb-4">
            <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
              <path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
          </div>
          <h3 className="text-base font-bold text-slate-900">No co-travellers saved yet</h3>
          <p className="text-xs text-slate-500 max-w-sm mt-1 mb-6">
            Add companions, family members, or colleagues to speed up future expedition reservations and dietary preferences.
          </p>
          <button
            type="button"
            onClick={openAddModal}
            className="rounded-full bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors cursor-pointer"
          >
            + Add First Co-Traveller
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {travellers.map((t) => (
            <div
              key={t.id}
              className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs hover:border-slate-300 transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center font-bold text-slate-700 text-sm">
                      {t.fullName.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                        {t.fullName}
                        {t.isLead && (
                          <span className="rounded-full bg-indigo-50 border border-indigo-200 px-2 py-0.2 text-[0.625rem] font-bold text-indigo-700 uppercase">
                            Primary
                          </span>
                        )}
                      </h3>
                      <p className="text-xs text-slate-500 capitalize">
                        {t.relationship?.toLowerCase() || "Traveller"} · {t.gender?.toLowerCase() || "Not specified"}
                        {t.dateOfBirth ? ` · ${t.dateOfBirth}` : ""}
                      </p>
                    </div>
                  </div>

                  <span className="rounded-full bg-slate-50 border border-slate-200 px-2.5 py-0.5 text-[0.6875rem] font-medium text-slate-600">
                    {t.dietary || "Standard"}
                  </span>
                </div>

                {/* Additional metadata */}
                <div className="mt-4 pt-3 border-t border-slate-100 grid grid-cols-2 gap-2 text-xs text-slate-500">
                  <div>
                    <span className="text-[0.6875rem] text-slate-400 block">Phone:</span>
                    <span className="font-mono text-slate-700">{t.phone || "—"}</span>
                  </div>
                  <div>
                    <span className="text-[0.6875rem] text-slate-400 block">Govt ID:</span>
                    <span className="font-mono text-slate-700">
                      {t.idType ? `${t.idType} (${t.idNumber ? `**** ${t.idNumber.slice(-4)}` : "Verified"})` : "—"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => openEditModal(t)}
                  className="rounded-full border border-slate-200 px-3.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(t.id, t.fullName)}
                  className="rounded-full border border-rose-200 px-3.5 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        size="md"
        labelledBy="traveller-modal-title"
        busy={isSaving}
        closeOnBackdrop={false}
        header={
          <h3 id="traveller-modal-title" className="t-title text-ink">
            {editingTraveller ? "Edit Co-Traveller" : "Add Co-Traveller"}
          </h3>
        }
        footer={
          <ModalFooter layout="end">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              disabled={isSaving}
              className="h-11 rounded-full border border-paper-line bg-paper-0 px-5 t-label text-ink-soft hover:bg-paper-100 disabled:opacity-50 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="traveller-modal-form"
              disabled={isSaving}
              className="inline-flex h-11 min-w-[140px] items-center justify-center gap-2 rounded-full bg-crimson px-5 t-label text-ivory hover:bg-crimson-deep disabled:opacity-50 transition-colors cursor-pointer"
            >
              {isSaving && <Spinner size={14} className="text-ivory" />}
              <span>{isSaving ? "Saving…" : editingTraveller ? "Save Changes" : "Add Traveller"}</span>
            </button>
          </ModalFooter>
        }
      >
        <form id="traveller-modal-form" onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="t-body-sm font-semibold text-ink-soft block mb-1.5">
              Full Legal Name (as per Passport / Aadhaar) <span className="text-crimson">*</span>
            </label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Radhika Merchant"
              className="h-11 w-full rounded-full border border-paper-line bg-paper-0 px-4 text-base text-ink placeholder:text-ink-muted/60 outline-none focus:border-ink transition-colors"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="t-body-sm font-semibold text-ink-soft block mb-1.5">Relationship</label>
              <select
                value={relationship}
                onChange={(e) => setRelationship(e.target.value)}
                className="h-11 w-full rounded-full border border-paper-line bg-paper-0 px-4 text-base text-ink outline-none focus:border-ink transition-colors"
              >
                <option value="SELF">Self (Primary)</option>
                <option value="SPOUSE">Spouse</option>
                <option value="CHILD">Child</option>
                <option value="PARENT">Parent</option>
                <option value="FRIEND">Friend</option>
                <option value="COLLEAGUE">Colleague</option>
                <option value="OTHER">Other</option>
              </select>
            </div>

            <div>
              <label className="t-body-sm font-semibold text-ink-soft block mb-1.5">Gender</label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value)}
                className="h-11 w-full rounded-full border border-paper-line bg-paper-0 px-4 text-base text-ink outline-none focus:border-ink transition-colors"
              >
                <option value="MALE">Male</option>
                <option value="FEMALE">Female</option>
                <option value="OTHER">Other</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="t-body-sm font-semibold text-ink-soft block mb-1.5">Date of Birth / Age</label>
              <input
                type="text"
                value={dateOfBirth}
                onChange={(e) => setDateOfBirth(e.target.value)}
                placeholder="YYYY-MM-DD or Age (e.g. 28)"
                className="h-11 w-full rounded-full border border-paper-line bg-paper-0 px-4 text-base text-ink placeholder:text-ink-muted/60 outline-none focus:border-ink transition-colors"
              />
            </div>

            <div>
              <label className="t-body-sm font-semibold text-ink-soft block mb-1.5">Dietary Preference</label>
              <select
                value={dietary}
                onChange={(e) => setDietary(e.target.value)}
                className="h-11 w-full rounded-full border border-paper-line bg-paper-0 px-4 text-base text-ink outline-none focus:border-ink transition-colors"
              >
                <option value="Standard">Standard</option>
                <option value="Vegetarian">Vegetarian</option>
                <option value="Vegan">Vegan</option>
                <option value="Jain">Jain</option>
                <option value="Gluten-Free">Gluten-Free</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="t-body-sm font-semibold text-ink-soft block mb-1.5">Phone Number</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className="h-11 w-full rounded-full border border-paper-line bg-paper-0 px-4 text-base text-ink placeholder:text-ink-muted/60 outline-none focus:border-ink transition-colors"
              />
            </div>

            <div>
              <label className="t-body-sm font-semibold text-ink-soft block mb-1.5">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="companion@domain.com"
                className="h-11 w-full rounded-full border border-paper-line bg-paper-0 px-4 text-base text-ink placeholder:text-ink-muted/60 outline-none focus:border-ink transition-colors"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="t-body-sm font-semibold text-ink-soft block mb-1.5">ID Type (Optional)</label>
              <select
                value={idType}
                onChange={(e) => setIdType(e.target.value)}
                className="h-11 w-full rounded-full border border-paper-line bg-paper-0 px-4 text-base text-ink outline-none focus:border-ink transition-colors"
              >
                <option value="AADHAAR">Aadhaar</option>
                <option value="PASSPORT">Passport</option>
                <option value="VOTER_ID">Voter ID</option>
                <option value="DRIVING_LICENSE">Driving License</option>
              </select>
            </div>

            <div>
              <label className="t-body-sm font-semibold text-ink-soft block mb-1.5">ID Number</label>
              <input
                type="text"
                value={idNumber}
                onChange={(e) => setIdNumber(e.target.value)}
                placeholder="e.g. 1234 5678 9012"
                className="h-11 w-full rounded-full border border-paper-line bg-paper-0 px-4 text-base text-ink placeholder:text-ink-muted/60 outline-none focus:border-ink transition-colors"
              />
            </div>
          </div>

          <div className="pt-1">
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={isLead}
                onChange={(e) => setIsLead(e.target.checked)}
                className="h-4 w-4 rounded border-paper-line accent-crimson"
              />
              <span className="t-body-sm font-semibold text-ink-soft">
                Set as default primary traveller for checkout
              </span>
            </label>
          </div>
        </form>
      </Modal>
    </div>
  );
}
