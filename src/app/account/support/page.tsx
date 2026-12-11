import type { Metadata } from "next";
import { Support } from "@/components/account/views/Support";

export const metadata: Metadata = { title: "Help and support" };

export default function Page() {
  return <Support />;
}
