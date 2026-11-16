"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiError, api } from "./client-api";

export interface Me {
  id: string;
  email: string;
  name: string | null;
  phone?: string | null;
  originCity?: string | null;
  travelStyle?: string | null;
  companyName?: string | null;
  gstin?: string | null;
  role: "MEMBER" | "SCOUT" | "CURATOR" | "ADMIN" | "SUPER_ADMIN";
  scout: {
    id: string;
    cohort: string | null;
    onboardedAt: string | null;
    totalReferrals: number;
    totalConverted: number;
    referralLink: { code: string; clicks: number } | null;
  } | null;
}

/** Who is signed in, from the httpOnly cookie. `null` once we know nobody is. */
export function useSession() {
  const [me, setMe] = useState<Me | null | undefined>(undefined); // undefined = still asking
  const refresh = useCallback(async () => {
    try {
      setMe(await api<Me>("/api/auth/me"));
    } catch (e) {
      if (e instanceof ApiError && (e.status === 401 || e.status === 403)) setMe(null);
      else setMe(null);
    }
  }, []);
  useEffect(() => {
    refresh();
  }, [refresh]);
  return { me, refresh };
}

export const logout = () => api("/api/auth/logout", { method: "POST", body: {} });
