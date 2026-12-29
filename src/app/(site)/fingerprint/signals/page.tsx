import type { Metadata } from "next";
import { SignalsView } from "@/components/signals-view";

export const metadata: Metadata = { title: "원시 데이터" };

export default function SignalsPage() {
  return <SignalsView />;
}
