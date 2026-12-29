import type { Metadata } from "next";
import { SummaryView } from "@/components/summary-view";

export const metadata: Metadata = { title: "요약" };

export default function SummaryPage() {
  return <SummaryView />;
}
