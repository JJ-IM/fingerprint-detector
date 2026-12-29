import type { Metadata } from "next";
import { ChecksView } from "@/components/checks-view";

export const metadata: Metadata = { title: "점검" };

export default function ChecksPage() {
  return <ChecksView />;
}
