import type { Metadata } from "next";
import { Travellers } from "@/components/account/views/Travellers";

export const metadata: Metadata = { title: "Travellers" };

export default function Page() {
  return <Travellers />;
}
