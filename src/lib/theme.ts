import { useSyncExternalStore } from "react";

function subscribe(listener: () => void) {
  const observer = new MutationObserver(listener);
  observer.observe(document.documentElement, { attributeFilter: ["class"] });
  return () => observer.disconnect();
}

/** 서버에서는 알 수 없으므로 null */
export function useIsDark(): boolean | null {
  return useSyncExternalStore(
    subscribe,
    () => document.documentElement.classList.contains("dark"),
    () => null
  );
}

export function toggleTheme() {
  const dark = !document.documentElement.classList.contains("dark");
  document.documentElement.classList.toggle("dark", dark);
  try {
    // 시스템 설정과 같아지면 저장하지 않아 이후 시스템 변경을 따라간다
    if (dark === matchMedia("(prefers-color-scheme: dark)").matches) {
      localStorage.removeItem("theme");
    } else {
      localStorage.setItem("theme", dark ? "dark" : "light");
    }
  } catch {
    // 저장소가 막혀 있으면 이번 방문에만 적용된다
  }
}
