import type { Metadata } from "next";
import { Suspense } from "react";
import { ScoutEnter } from "@/components/scouts/ScoutEnter";

export const metadata: Metadata = { title: "Scout sign in", robots: { index: false, follow: false } };

export default function ScoutEnterPage() {
  return (
    <Suspense fallback={null}>
      <ScoutEnter />
    </Suspense>
  );
}
