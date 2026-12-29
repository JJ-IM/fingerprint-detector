"use client";

import { Moon, Sun } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import { toggleTheme, useIsDark } from "@/lib/theme";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/fingerprint", label: "요약" },
  { href: "/fingerprint/checks", label: "점검" },
  { href: "/fingerprint/signals", label: "원시 데이터" },
  { href: "/ip", label: "IP 조회" },
];

export function SiteHeader() {
  const pathname = usePathname();
  const isDark = useIsDark();
  const isCurrent = (href: string) =>
    href === "/ip" ? pathname.startsWith("/ip") : pathname === href;

  return (
    <header className="sticky top-0 z-[1000] border-b bg-background">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-8 px-4 sm:px-6">
        <Link href="/fingerprint" className="flex h-14 items-center font-bold tracking-tight">
          Fingerprint Detector
        </Link>
        <nav
          aria-label="주 메뉴"
          className="order-last -mx-3 flex w-[calc(100%+1.5rem)] md:order-none md:mx-0 md:w-auto"
        >
          {NAV.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              aria-current={isCurrent(href) ? "page" : undefined}
              className={cn(
                "flex h-11 items-center border-b-2 border-transparent px-3 text-[0.9375rem] md:h-14",
                isCurrent(href)
                  ? "border-foreground font-bold"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {label}
            </Link>
          ))}
        </nav>
        <Button
          variant="ghost"
          size="icon-lg"
          className="ml-auto"
          onClick={toggleTheme}
          aria-label={isDark ? "밝은 화면으로 바꾸기" : "어두운 화면으로 바꾸기"}
        >
          {isDark ? <Sun aria-hidden /> : <Moon aria-hidden />}
        </Button>
      </div>
    </header>
  );
}
