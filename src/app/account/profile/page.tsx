import type { Metadata } from "next";
import { Profile } from "@/components/account/views/Profile";

export const metadata: Metadata = { title: "Personal information" };

export default function Page() {
  return <Profile />;
}
