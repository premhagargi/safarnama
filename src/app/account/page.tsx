import type { Metadata } from "next";
import { Overview } from "@/components/account/views/Overview";

export const metadata: Metadata = { title: "Account" };

export default function Page() {
  return <Overview />;
}
