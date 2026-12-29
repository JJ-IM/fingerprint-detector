import type { CheckStatus } from "@/lib/checks";
import { cn } from "@/lib/utils";

const VERDICTS: Record<CheckStatus, { label: string; className: string }> = {
  flag: { label: "이상", className: "bg-flag px-2 font-bold text-flag-foreground" },
  notice: { label: "참고", className: "border border-notice px-2 font-bold text-notice" },
  pass: { label: "정상", className: "text-foreground" },
  unknown: { label: "확인 불가", className: "text-muted-foreground" },
};

export function Verdict({ status, label }: { status: CheckStatus; label?: string }) {
  const verdict = VERDICTS[status];
  return (
    <span
      className={cn(
        "inline-block rounded-sm py-px text-sm whitespace-nowrap",
        verdict.className
      )}
    >
      {label ?? verdict.label}
    </span>
  );
}
