import type { Metadata } from "next";
import { HomePage } from "@/components/home/HomePage";

/** Home with the full-screen photo, beside the current one until one is picked. Not linked, not indexed. */
export const metadata: Metadata = { title: "Home, full-screen photo", robots: { index: false, follow: false } };

export default function Page() {
  return <HomePage look="photo" />;
}
