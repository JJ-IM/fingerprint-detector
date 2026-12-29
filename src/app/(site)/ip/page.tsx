import type { Metadata } from "next";
import { IPView } from "@/components/ip-view";

export const metadata: Metadata = { title: "IP 조회" };

export default function IPPage() {
  return <IPView address="" />;
}
