"use client";

import { Check, Copy } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

type CopyState = "idle" | "copied" | "failed";

export function CopyButton({
  text,
  label,
  iconOnly = false,
}: {
  text: string;
  /** 무엇을 복사하는지. 아이콘만 보일 때는 접근성 이름이 된다 */
  label: string;
  iconOnly?: boolean;
}) {
  const [state, setState] = useState<CopyState>("idle");

  useEffect(() => {
    if (state === "idle") return;
    const timer = setTimeout(() => setState("idle"), 2000);
    return () => clearTimeout(timer);
  }, [state]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch {
      setState("failed");
    }
  };

  const message = { idle: label, copied: "복사했습니다", failed: "복사하지 못했습니다" }[state];
  return (
    <Button
      type="button"
      variant={iconOnly ? "ghost" : "outline"}
      size={iconOnly ? "icon" : "default"}
      onClick={copy}
      aria-label={iconOnly ? message : undefined}
      title={iconOnly ? message : undefined}
      className={iconOnly ? "text-muted-foreground" : undefined}
    >
      {state === "copied" ? <Check aria-hidden /> : <Copy aria-hidden />}
      {!iconOnly && <span aria-live="polite">{message}</span>}
      {iconOnly && state === "failed" && <span className="sr-only" role="status">{message}</span>}
    </Button>
  );
}
