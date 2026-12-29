import { getBrowserName, getOSName, type ClientHints } from "./browser-info";
import type { FingerprintData } from "./types";

export interface BrowserFact {
  label: string;
  /** undefined: 아직 수집 전, null: 브라우저가 알려주지 않음 */
  value: string | null | undefined;
}

const text = (value: unknown) =>
  typeof value === "string" && value !== "" ? value : null;

/** 수집이 끝난 카테고리의 값부터 채운다 */
export function describeBrowser(raw: Partial<FingerprintData>): BrowserFact[] {
  const { navigator: nav, screen, timing, hardware, webgl } = raw;
  const when = <T,>(category: T | undefined, read: (c: T) => string | null) =>
    category && read(category);

  return [
    {
      label: "브라우저",
      value: when(nav, (n) => getBrowserName(String(n.userAgent), "brave" in navigator)),
    },
    {
      label: "운영체제",
      value: when(nav, (n) =>
        getOSName(
          String(n.userAgent),
          n.userAgentData as ClientHints | null,
          Number(n.maxTouchPoints)
        )
      ),
    },
    {
      label: "화면",
      value: when(screen, (s) => `${s.width} × ${s.height}, 배율 ${s.devicePixelRatio}`),
    },
    { label: "터치", value: when(nav, (n) => touchText(Number(n.maxTouchPoints))) },
    {
      label: "언어",
      value: when(nav, (n) => (n.languages as string[]).join(", ") || null),
    },
    { label: "시간대", value: when(timing, (t) => text(t.timezone)) },
    {
      label: "CPU",
      value: when(hardware, (h) =>
        h.hardwareConcurrency ? `논리 코어 ${h.hardwareConcurrency}개` : null
      ),
    },
    {
      label: "메모리",
      value: when(hardware, (h) => (h.deviceMemory ? `약 ${h.deviceMemory} GB` : null)),
    },
    {
      label: "그래픽",
      value: when(webgl, (w) => text(w.unmaskedRenderer) ?? text(w.renderer)),
    },
  ];
}

const touchText = (points: number) =>
  points > 0 ? `지원, 동시에 ${points}곳` : "지원하지 않음";
