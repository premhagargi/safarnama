"use client";

import React, { useState } from "react";
import { SavedTravellerItem } from "./types";
import { api, ApiError } from "@/lib/client-api";
import { toast } from "sonner";
import { Spinner } from "@/components/ui/Spinner";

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
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 transition-colors cursor-pointer"
        >
          <span>+ Add New Co-Traveller</span>
        </button>
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-20 gap-3 rounded-2xl border border-dashed border-slate-200 bg-white">
          <Spinner size={24} className="text-indigo-600" />
          <p className="text-xs text-slate-500 font-medium">Loading saved travellers…</p>
        </div>
      ) : travellers.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 px-4 text-center rounded-2xl border border-slate-200 bg-white p-8 shadow-xs">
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
            className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors cursor-pointer"
          >
            + Add First Co-Traveller
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {travellers.map((t) => (
            <div
              key={t.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs hover:border-slate-300 transition-all flex flex-col justify-between"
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

                  <span className="rounded-lg bg-slate-50 border border-slate-200 px-2 py-0.5 text-[0.6875rem] font-medium text-slate-600">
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
                  className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(t.id, t.fullName)}
                  className="rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-900/60 backdrop-blur-sm animate-fadeIn"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isSaving) setModalOpen(false);
          }}
        >
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-5">
              <h3 className="text-lg font-bold text-slate-900">
                {editingTraveller ? "Edit Co-Traveller" : "Add Co-Traveller"}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  Full Legal Name (as per Passport / Aadhaar) *
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Radhika Merchant"
                  className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs text-slate-900 outline-none focus:border-indigo-600"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Relationship</label>
                  <select
                    value={relationship}
                    onChange={(e) => setRelationship(e.target.value)}
                    className="h-10 w-full rounded-xl border border-slate-200 px-2.5 text-xs text-slate-900 outline-none focus:border-indigo-600 bg-white"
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
                  <label className="text-xs font-bold text-slate-700 block mb-1">Gender</label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value)}
                    className="h-10 w-full rounded-xl border border-slate-200 px-2.5 text-xs text-slate-900 outline-none focus:border-indigo-600 bg-white"
                  >
                    <option value="MALE">Male</option>
                    <option value="FEMALE">Female</option>
                    <option value="OTHER">Other</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Date of Birth / Age</label>
                  <input
                    type="text"
                    value={dateOfBirth}
                    onChange={(e) => setDateOfBirth(e.target.value)}
                    placeholder="YYYY-MM-DD or Age (e.g. 28)"
                    className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs text-slate-900 outline-none focus:border-indigo-600"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Dietary Preference</label>
                  <select
                    value={dietary}
                    onChange={(e) => setDietary(e.target.value)}
                    className="h-10 w-full rounded-xl border border-slate-200 px-2.5 text-xs text-slate-900 outline-none focus:border-indigo-600 bg-white"
                  >
                    <option value="Standard">Standard</option>
                    <option value="Vegetarian">Vegetarian</option>
                    <option value="Vegan">Vegan</option>
                    <option value="Jain">Jain</option>
                    <option value="Gluten-Free">Gluten-Free</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Phone Number</label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs text-slate-900 outline-none focus:border-indigo-600"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Email</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="companion@domain.com"
                    className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs text-slate-900 outline-none focus:border-indigo-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">ID Type (Optional)</label>
                  <select
                    value={idType}
                    onChange={(e) => setIdType(e.target.value)}
                    className="h-10 w-full rounded-xl border border-slate-200 px-2.5 text-xs text-slate-900 outline-none focus:border-indigo-600 bg-white"
                  >
                    <option value="AADHAAR">Aadhaar</option>
                    <option value="PASSPORT">Passport</option>
                    <option value="VOTER_ID">Voter ID</option>
                    <option value="DRIVING_LICENSE">Driving License</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">ID Number</label>
                  <input
                    type="text"
                    value={idNumber}
                    onChange={(e) => setIdNumber(e.target.value)}
                    placeholder="e.g. 1234 5678 9012"
                    className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs text-slate-900 outline-none focus:border-indigo-600"
                  />
                </div>
              </div>

              <div className="pt-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isLead}
                    onChange={(e) => setIsLead(e.target.checked)}
                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span className="text-xs font-semibold text-slate-700">
                    Set as default primary traveller for checkout
                  </span>
                </label>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  disabled={isSaving}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 shadow-sm disabled:opacity-50 cursor-pointer"
                >
                  {isSaving && <Spinner size={14} className="text-white" />}
                  <span>{isSaving ? "Saving…" : editingTraveller ? "Save Changes" : "Add Traveller"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
