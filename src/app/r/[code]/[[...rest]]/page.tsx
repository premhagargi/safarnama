import type { Metadata } from "next";
import { ReferralLanding } from "@/components/scouts/ReferralLanding";

export const metadata: Metadata = { title: "You were invited", robots: { index: false, follow: false } };

export default async function ReferralPage({ params }: { params: Promise<{ code: string; rest?: string[] }> }) {
  const { code, rest = [] } = await params;
  return <ReferralLanding code={decodeURIComponent(code)} rest={rest} />;
}
