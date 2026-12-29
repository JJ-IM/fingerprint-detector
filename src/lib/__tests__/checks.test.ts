import { describe, expect, it } from "vitest";
import { checkIPTimezone, countByStatus, formatOffset, offsetOfTimezone, runChecks } from "../checks";
import type { Probes } from "../probes";
import { cleanProbes, windowsChrome } from "./fixtures";

type Raw = Parameters<typeof windowsChrome>[0];

const problems = (raw: Raw, probes: Partial<Probes> = {}) =>
  runChecks(windowsChrome(raw), cleanProbes(probes))
    .filter((c) => c.status === "flag" || c.status === "notice")
    .map((c) => `${c.id}:${c.status}`);

describe("정상 브라우저에는 이상을 표시하지 않는다", () => {
  it("Windows Chrome", () => {
    expect(problems({})).toEqual([]);
  });

  it("iPhone Safari: UA에 'Mac OS X'가 있어도 Mac이 아니다", () => {
    const ua =
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";
    expect(
      problems(
        {
          navigator: {
            userAgent: ua, userAgentData: null, platform: "iPhone",
            maxTouchPoints: 5, deviceMemory: undefined, hardwareConcurrency: 4,
          },
          webgl: { unmaskedRenderer: "Apple GPU" },
        },
        {
          hasWindowChrome: false,
          worker: { userAgent: ua, platform: "iPhone", language: "ko-KR", hardwareConcurrency: 4 },
        }
      )
    ).toEqual([]);
  });

  it("Android WebView: 플러그인과 window.chrome이 없어도 정상이다", () => {
    const ua =
      "Mozilla/5.0 (Linux; Android 15; SM-S921N; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/143.0.0.0 Mobile Safari/537.36";
    expect(
      problems(
        {
          navigator: {
            userAgent: ua, platform: "Linux armv81", maxTouchPoints: 5, pdfViewerEnabled: false,
            hardwareConcurrency: 8, deviceMemory: 8,
            userAgentData: { platform: "Android", brands: [{ brand: "Chromium", version: "143" }] },
          },
          plugins: { plugins: [], pluginsCount: 0 },
        },
        {
          hasWindowChrome: false,
          worker: { userAgent: ua, platform: "Linux armv81", language: "ko-KR", hardwareConcurrency: 8 },
        }
      )
    ).toEqual([]);
  });

  it("창을 확대해 DPR이 커져도 정상이다", () => {
    expect(problems({ screen: { devicePixelRatio: 5 } })).toEqual([]);
  });

  it("UTC 시간대만으로 Tor라고 하지 않는다", () => {
    expect(problems({ timing: { timezone: "UTC", timezoneOffset: 0 } })).toEqual([]);
  });
});

describe("이상 감지", () => {
  it.each<[string, Raw, Partial<Probes>, string]>([
    ["webdriver", { navigator: { webdriver: true } }, {}, "webdriver:flag"],
    [
      "다른 OS로 바꾼 UA",
      { navigator: { platform: "MacIntel" } },
      { worker: { ...cleanProbes().worker!, platform: "MacIntel" } },
      "ua-platform:flag",
    ],
    [
      "Client Hints와 다른 버전",
      { navigator: { userAgentData: { platform: "Windows", brands: [{ brand: "Chromium", version: "120" }] } } },
      {},
      "ua-client-hints:flag",
    ],
    [
      "워커와 다른 코어 수",
      {},
      { worker: { ...cleanProbes().worker!, hardwareConcurrency: 4 } },
      "worker:flag",
    ],
    ["시차가 맞지 않는 시간대", { timing: { timezone: "America/New_York" } }, {}, "timezone:flag"],
    ["2의 거듭제곱이 아닌 메모리", { navigator: { deviceMemory: 12 } }, {}, "hardware:flag"],
    ["바뀐 내장 함수", {}, { replacedNatives: ["HTMLCanvasElement.toDataURL"] }, "natives:flag"],
    ["Canvas 노이즈는 지문 방지 브라우저의 기본 동작이라 참고", {}, { canvasAlteredPixels: 3 }, "canvas-pixels:notice"],
    ["소프트웨어 렌더러는 참고", { webgl: { unmaskedRenderer: "ANGLE (Google, SwiftShader)" } }, {}, "renderer:notice"],
    ["Brave는 참고", {}, { isBrave: true }, "privacy-browser:notice"],
  ])("%s", (_name, raw, probes, expected) => {
    expect(problems(raw, probes)).toEqual([expected]);
  });

  it("측정하지 못한 항목은 정상이 아니라 확인 불가로 센다", () => {
    const checks = runChecks(
      windowsChrome({ navigator: { userAgentData: null } }),
      cleanProbes({ worker: null, canvasAlteredPixels: null, canvasRepeatable: null })
    );
    expect(countByStatus(checks)).toMatchObject({ unknown: 4, flag: 0 });
  });
});

describe("시간대 오프셋", () => {
  const winter = new Date("2026-01-15T12:34:56Z");
  const summer = new Date("2026-07-15T12:34:56Z");

  it("서머타임을 반영한다", () => {
    expect(offsetOfTimezone("Asia/Seoul", winter)).toBe(-540);
    expect(offsetOfTimezone("America/New_York", winter)).toBe(300);
    expect(offsetOfTimezone("America/New_York", summer)).toBe(240);
    expect(offsetOfTimezone("Asia/Kolkata", winter)).toBe(-330);
    expect(offsetOfTimezone("Not/AZone", winter)).toBeNull();
  });

  it("UTC 표기로 바꾼다", () => {
    expect(formatOffset(-540)).toBe("UTC+09:00");
    expect(formatOffset(300)).toBe("UTC-05:00");
    expect(formatOffset(0)).toBe("UTC+00:00");
  });
});

describe("브라우저 시간대와 IP 위치", () => {
  const raw = windowsChrome();
  const status = (timezone: string | null) =>
    checkIPTimezone(raw, timezone, "조회 중").status;

  it("이름이 달라도 시차가 같으면 정상이다", () => {
    expect(status("Asia/Seoul")).toBe("pass");
    expect(status("Asia/Tokyo")).toBe("pass");
  });

  it("시차가 다르면 참고, 비교할 수 없으면 확인 불가다", () => {
    expect(status("America/New_York")).toBe("notice");
    expect(status(null)).toBe("unknown");
    expect(status("")).toBe("unknown");
  });
});
