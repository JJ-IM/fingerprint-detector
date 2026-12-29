/**
 * 브라우저가 답한 값이 서로 맞는지 점검한다.
 *
 * 각 점검은 측정값과 기준을 함께 돌려주어 화면에서 근거를 그대로 보여줄 수 있게 한다.
 * 점수나 확률은 만들지 않는다. 뒷받침할 통계가 없기 때문이다.
 */

import { osFamilyFromUA, type ClientHints, type OSFamily } from "./browser-info";
import type { Probes } from "./probes";
import type { FingerprintData } from "./types";

/**
 * pass: 기준에 맞음
 * flag: 정상 브라우저에서는 나오지 않는 값
 * notice: 정상 환경에서도 나올 수 있지만 알아둘 만한 값
 * unknown: 이 브라우저에서는 확인할 수 없음
 */
export type CheckStatus = "pass" | "flag" | "notice" | "unknown";
export type CheckGroup = "automation" | "consistency" | "tamper" | "environment";

export interface CheckResult {
  id: string;
  group: CheckGroup;
  title: string;
  status: CheckStatus;
  measured: string;
  expected: string;
  why: string;
}

export const CHECK_GROUPS: Record<CheckGroup, { title: string; description: string }> = {
  automation: {
    title: "자동화 흔적",
    description: "Selenium·Puppeteer 같은 도구가 브라우저를 조종할 때 남는 표시",
  },
  consistency: {
    title: "값끼리 맞는지",
    description: "같은 사실을 여러 경로로 물었을 때 답이 서로 맞는지",
  },
  tamper: {
    title: "값을 바꾼 흔적",
    description: "확장 프로그램이나 브라우저가 지문 값을 일부러 바꾸는지",
  },
  environment: {
    title: "실행 환경",
    description: "가상 머신이나 프라이버시 모드처럼 결과 해석에 영향을 주는 환경",
  },
};

const OS_LABELS: Record<OSFamily, string> = {
  windows: "Windows",
  macos: "macOS",
  ios: "iOS",
  android: "Android",
  chromeos: "ChromeOS",
  linux: "Linux",
};

const PLATFORM_PATTERNS: Record<OSFamily, { pattern: RegExp; label: string }> = {
  windows: { pattern: /^Win/, label: "Win32" },
  macos: { pattern: /^Mac/, label: "MacIntel" },
  ios: { pattern: /^(iPhone|iPad|iPod|Mac)/, label: "iPhone 또는 iPad" },
  android: { pattern: /^(Linux|Android)/, label: "Linux armv…" },
  chromeos: { pattern: /^Linux/, label: "Linux x86_64" },
  linux: { pattern: /^(Linux|X11|\w*BSD)/, label: "Linux x86_64" },
};

const CLIENT_HINT_PLATFORMS: Record<string, OSFamily> = {
  Windows: "windows",
  macOS: "macos",
  iOS: "ios",
  Android: "android",
  "Chrome OS": "chromeos",
  "Chromium OS": "chromeos",
  Linux: "linux",
};

export function runChecks(
  raw: FingerprintData,
  probes: Probes,
  now = new Date()
): CheckResult[] {
  return [
    checkWebdriver(raw),
    checkHeadless(raw),
    checkAutomationGlobals(probes),
    checkPlatform(raw),
    checkClientHints(raw),
    checkWorker(raw, probes),
    checkTouch(raw),
    checkLanguage(raw),
    checkTimezone(raw, now),
    checkScreen(raw),
    checkHardware(raw),
    checkPlugins(raw),
    checkWindowChrome(raw, probes),
    checkNatives(probes),
    checkNavigatorProps(probes),
    checkCanvasPixels(probes),
    checkCanvasRepeat(probes),
    checkTimer(raw),
    checkRenderer(raw),
    checkPrivacyBrowser(raw, probes),
  ];
}

type Verdict = Pick<CheckResult, "status" | "measured">;

const text = (value: unknown) => (typeof value === "string" ? value : "");
const uaOf = (raw: FingerprintData) => text(raw.navigator.userAgent);
const isMobileUA = (ua: string) => /Mobile|Android|iPhone|iPod/.test(ua);

function checkWebdriver(raw: FingerprintData): CheckResult {
  const value = raw.navigator.webdriver;
  return {
    id: "webdriver",
    group: "automation",
    title: "자동 조종 표시",
    status: value === true ? "flag" : "pass",
    measured: `navigator.webdriver = ${String(value)}`,
    expected: "false 또는 없음",
    why: "브라우저가 자동화 도구로 조종될 때 표준에 따라 true가 됩니다.",
  };
}

function checkHeadless(raw: FingerprintData): CheckResult {
  const ua = uaOf(raw);
  const hints = raw.navigator.userAgentData as ClientHints | null;
  const brands = (hints?.brands ?? []).map((b) => b.brand);
  const found =
    ua.match(/Headless\w*|PhantomJS|Puppeteer|Playwright/i)?.[0] ??
    brands.find((b) => /headless/i.test(b));
  return {
    id: "headless",
    group: "automation",
    title: "화면 없는 브라우저 표기",
    status: found ? "flag" : "pass",
    measured: found ?? "표기 없음",
    expected: "표기 없음",
    why: "창을 띄우지 않는 헤드리스 브라우저는 이름에 그 사실을 적습니다.",
  };
}

function checkAutomationGlobals(probes: Probes): CheckResult {
  const found = probes.automationGlobals;
  return {
    id: "automation-globals",
    group: "automation",
    title: "자동화 도구의 전역 변수",
    status: found.length ? "flag" : "pass",
    measured: found.length ? found.join(", ") : "발견되지 않음",
    expected: "발견되지 않음",
    why: "일부 자동화 도구는 페이지 안에 알려진 이름의 변수를 남깁니다.",
  };
}

function checkPlatform(raw: FingerprintData): CheckResult {
  const os = osFamilyFromUA(uaOf(raw));
  const platform = text(raw.navigator.platform);
  const verdict = ((): Verdict => {
    if (!os) return { status: "unknown", measured: "User-Agent에서 OS를 알 수 없음" };
    // 일부 Android 브라우저는 platform을 비워 둔다
    if (!platform) return { status: "unknown", measured: "platform이 비어 있음" };
    return {
      status: PLATFORM_PATTERNS[os].pattern.test(platform) ? "pass" : "flag",
      measured: `${OS_LABELS[os]} / ${platform}`,
    };
  })();
  return {
    id: "ua-platform",
    group: "consistency",
    title: "User-Agent와 platform",
    ...verdict,
    expected: os ? `${OS_LABELS[os]}라면 ${PLATFORM_PATTERNS[os].label}` : "같은 운영체제",
    why: "User-Agent만 바꾸면 platform에 원래 운영체제가 남습니다.",
  };
}

function checkClientHints(raw: FingerprintData): CheckResult {
  const ua = uaOf(raw);
  const hints = raw.navigator.userAgentData as ClientHints | null;
  const verdict = ((): Verdict => {
    if (!hints) return { status: "unknown", measured: "Client Hints 미지원 브라우저" };

    const uaOS = osFamilyFromUA(ua);
    const hintOS = CLIENT_HINT_PLATFORMS[hints.platform ?? ""];
    // Android의 "데스크톱 사이트 보기"는 UA를 Linux로 바꾼다
    const isDesktopSite = uaOS === "linux" && hintOS === "android";
    const osMatches = !uaOS || !hintOS || uaOS === hintOS || isDesktopSite;

    const uaMajor = ua.match(/Chrome\/(\d+)/)?.[1];
    const hintMajor = hints.brands?.find((b) => b.brand === "Chromium")?.version;
    const versionMatches = !uaMajor || !hintMajor || uaMajor === hintMajor;

    return {
      status: osMatches && versionMatches ? "pass" : "flag",
      measured: `UA ${uaOS ? OS_LABELS[uaOS] : "?"} ${uaMajor ?? "?"} / Client Hints ${hints.platform || "?"} ${hintMajor ?? "?"}`,
    };
  })();
  return {
    id: "ua-client-hints",
    group: "consistency",
    title: "User-Agent와 Client Hints",
    ...verdict,
    expected: "같은 운영체제와 같은 Chromium 버전",
    why: "두 값은 브라우저가 같은 정보로 만듭니다. 다르면 한쪽만 바뀐 것입니다.",
  };
}

function checkWorker(raw: FingerprintData, probes: Probes): CheckResult {
  const { worker } = probes;
  const verdict = ((): Verdict => {
    if (!worker) return { status: "unknown", measured: "워커를 실행할 수 없음" };
    const fields = ["userAgent", "platform", "language", "hardwareConcurrency"] as const;
    const different = fields.filter((f) => worker[f] !== raw.navigator[f]);
    return different.length
      ? {
          status: "flag",
          measured: different
            .map((f) => `${f}: ${String(raw.navigator[f])} / 워커 ${String(worker[f])}`)
            .join("\n"),
        }
      : { status: "pass", measured: `${fields.length}개 값이 모두 같음` };
  })();
  return {
    id: "worker",
    group: "consistency",
    title: "페이지와 워커",
    ...verdict,
    expected: "페이지와 워커가 같은 값",
    why: "값을 바꾸는 도구는 페이지만 고치고 백그라운드 워커를 놓치는 경우가 많습니다.",
  };
}

function checkTouch(raw: FingerprintData): CheckResult {
  const mobile = isMobileUA(uaOf(raw));
  const points = Number(raw.navigator.maxTouchPoints ?? 0);
  return {
    id: "touch",
    group: "consistency",
    title: "모바일 표기와 터치 화면",
    status: mobile && points === 0 ? "flag" : "pass",
    measured: `${mobile ? "모바일" : "데스크톱"} / 터치 지점 ${points}개`,
    expected: "모바일이면 터치 지점 1개 이상",
    why: "데스크톱에서 휴대폰인 척하면 터치 화면이 없다고 나오기 쉽습니다.",
  };
}

function checkLanguage(raw: FingerprintData): CheckResult {
  const language = text(raw.navigator.language);
  const languages = Array.isArray(raw.navigator.languages)
    ? (raw.navigator.languages as string[])
    : [];
  return {
    id: "language",
    group: "consistency",
    title: "기본 언어와 언어 목록",
    status: language && languages[0] === language ? "pass" : "flag",
    measured: `${language || "없음"} / ${languages.join(", ") || "없음"}`,
    expected: "목록의 첫 언어가 기본 언어",
    why: "표준에 따라 기본 언어는 목록의 첫 항목과 같아야 합니다.",
  };
}

/** 특정 시간대의 UTC 오프셋(분). Date.getTimezoneOffset()과 부호가 같다. */
export function offsetOfTimezone(timeZone: string, at: Date): number | null {
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
    }).formatToParts(at);
    const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
    const local = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"));
    const utc = Math.floor(at.getTime() / 60_000) * 60_000;
    return (utc - local) / 60_000;
  } catch {
    return null;
  }
}

export function formatOffset(minutes: number): string {
  const sign = minutes > 0 ? "-" : "+";
  const abs = Math.abs(minutes);
  const hours = String(Math.floor(abs / 60)).padStart(2, "0");
  return `UTC${sign}${hours}:${String(abs % 60).padStart(2, "0")}`;
}

function checkTimezone(raw: FingerprintData, now: Date): CheckResult {
  const timezone = text(raw.timing.timezone);
  const actual = raw.timing.timezoneOffset;
  const verdict = ((): Verdict => {
    const expected = timezone ? offsetOfTimezone(timezone, now) : null;
    if (expected === null || typeof actual !== "number") {
      return { status: "unknown", measured: timezone || "시간대를 읽을 수 없음" };
    }
    return {
      status: expected === actual ? "pass" : "flag",
      measured: `${timezone} / ${formatOffset(actual)}`,
    };
  })();
  return {
    id: "timezone",
    group: "consistency",
    title: "시간대 이름과 시차",
    ...verdict,
    expected: "이름에 맞는 시차",
    why: "시간대를 속이는 도구가 이름과 시차 중 하나만 바꾸는 경우가 있습니다.",
  };
}

function checkScreen(raw: FingerprintData): CheckResult {
  const { width, height, availWidth, availHeight } = raw.screen as Record<string, number>;
  // 배율 반올림으로 1px까지는 넘을 수 있다
  const fits = availWidth <= width + 1 && availHeight <= height + 1;
  return {
    id: "screen",
    group: "consistency",
    title: "전체 화면과 사용 가능 영역",
    status: fits ? "pass" : "flag",
    measured: `${width}×${height} / ${availWidth}×${availHeight}`,
    expected: "사용 가능 영역이 전체보다 크지 않음",
    why: "작업 표시줄을 뺀 영역이 화면보다 클 수는 없습니다.",
  };
}

function checkHardware(raw: FingerprintData): CheckResult {
  const cores = raw.navigator.hardwareConcurrency;
  const memory = raw.navigator.deviceMemory;
  const coresOk =
    cores === undefined || (typeof cores === "number" && Number.isInteger(cores) && cores >= 1);
  const memoryOk =
    memory === undefined || (typeof memory === "number" && Number.isInteger(Math.log2(memory)));
  return {
    id: "hardware",
    group: "consistency",
    title: "CPU·메모리 값의 형식",
    status: coresOk && memoryOk ? "pass" : "flag",
    measured: `코어 ${cores ?? "비공개"} / 메모리 ${memory === undefined ? "비공개" : `${String(memory)} GB`}`,
    expected: "코어는 정수, 메모리는 2의 거듭제곱",
    why: "브라우저는 메모리를 2, 4, 8처럼 반올림해 알려줍니다. 12 같은 값은 나오지 않습니다.",
  };
}

function checkPlugins(raw: FingerprintData): CheckResult {
  const pdf = raw.navigator.pdfViewerEnabled;
  const count = Number(raw.plugins.pluginsCount ?? 0);
  return {
    id: "plugins",
    group: "consistency",
    title: "PDF 뷰어와 플러그인 목록",
    status:
      typeof pdf !== "boolean" ? "unknown" : pdf === count > 0 ? "pass" : "notice",
    measured: `PDF 뷰어 ${pdf === undefined ? "알 수 없음" : pdf ? "있음" : "없음"} / 플러그인 ${count}개`,
    expected: "PDF 뷰어가 있으면 플러그인 5개, 없으면 0개",
    why: "요즘 브라우저의 플러그인 목록은 PDF 뷰어 유무만 나타냅니다. 0개라고 해서 이상한 것은 아닙니다.",
  };
}

function checkWindowChrome(raw: FingerprintData, probes: Probes): CheckResult {
  const ua = uaOf(raw);
  const applies = /Chrome\//.test(ua) && !isMobileUA(ua);
  return {
    id: "window-chrome",
    group: "consistency",
    title: "Chrome 표기와 chrome 객체",
    status: !applies ? "unknown" : probes.hasWindowChrome ? "pass" : "notice",
    measured: !applies
      ? "데스크톱 Chromium 계열이 아니라 해당 없음"
      : `window.chrome ${probes.hasWindowChrome ? "있음" : "없음"}`,
    expected: "데스크톱 Chrome이면 있음",
    why: "다른 브라우저가 Chrome인 척하거나 앱에 내장된 브라우저일 때 없을 수 있습니다.",
  };
}

function checkNatives(probes: Probes): CheckResult {
  const found = probes.replacedNatives;
  return {
    id: "natives",
    group: "tamper",
    title: "바꿔치기된 내장 함수",
    status: found.length ? "flag" : "pass",
    measured: found.length ? found.join(", ") : "모두 원본",
    expected: "모두 원본",
    why: "확장 프로그램이 값을 속이려고 브라우저의 원래 함수를 자기 코드로 바꾼 흔적입니다.",
  };
}

function checkNavigatorProps(probes: Probes): CheckResult {
  const found = probes.overriddenNavigatorProps;
  return {
    id: "navigator-props",
    group: "tamper",
    title: "덮어쓴 navigator 속성",
    status: found.length ? "flag" : "pass",
    measured: found.length ? found.join(", ") : "없음",
    expected: "없음",
    why: "webdriver 같은 값을 숨기려고 navigator에 직접 덮어쓰면 이 자리에 흔적이 남습니다.",
  };
}

function checkCanvasPixels(probes: Probes): CheckResult {
  const altered = probes.canvasAlteredPixels;
  return {
    id: "canvas-pixels",
    group: "tamper",
    title: "Canvas 픽셀 변조",
    status: altered === null ? "unknown" : altered > 0 ? "notice" : "pass",
    measured: altered === null ? "Canvas를 읽을 수 없음" : `1,024개 중 ${altered}개가 다름`,
    expected: "칠한 색 그대로",
    why: "단색을 칠하고 다시 읽었는데 값이 다르면 노이즈가 섞인 것입니다. Brave처럼 지문 방지 기능이 기본인 브라우저에서도 나옵니다.",
  };
}

function checkCanvasRepeat(probes: Probes): CheckResult {
  const same = probes.canvasRepeatable;
  return {
    id: "canvas-repeat",
    group: "tamper",
    title: "Canvas 반복 결과",
    status: same === null ? "unknown" : same ? "pass" : "notice",
    measured: same === null ? "Canvas를 읽을 수 없음" : same ? "두 번 모두 같음" : "그릴 때마다 다름",
    expected: "두 번 모두 같음",
    why: "같은 그림은 항상 같은 결과가 나와야 합니다. 매번 다르면 지문 방지 기능이 노이즈를 섞는 것입니다.",
  };
}

function checkTimer(raw: FingerprintData): CheckResult {
  const precision = raw.timing.timerPrecision;
  return {
    id: "timer",
    group: "tamper",
    title: "시계 정밀도",
    status: typeof precision === "number" ? "pass" : "notice",
    measured: typeof precision === "number" ? `${precision} ms 단위` : "짧은 시간 안에 시계가 움직이지 않음",
    expected: "수 ms 이하 단위",
    why: "지문 저항 모드는 시계를 100 ms 단위로 거칠게 만들어 정밀 측정을 막습니다.",
  };
}

const VIRTUAL_RENDERER =
  /SwiftShader|llvmpipe|softpipe|Microsoft Basic Render|VirtualBox|VMware|Parallels|virgl/i;

function checkRenderer(raw: FingerprintData): CheckResult {
  const renderer = text(raw.webgl.unmaskedRenderer) || text(raw.webgl.renderer);
  const matched = renderer.match(VIRTUAL_RENDERER)?.[0];
  return {
    id: "renderer",
    group: "environment",
    title: "그래픽 처리 장치",
    status: !renderer || matched ? "notice" : "pass",
    measured: renderer || "WebGL을 사용할 수 없음",
    expected: "실제 GPU",
    why: "가상 머신이나 그래픽 가속이 꺼진 환경에서는 소프트웨어 렌더러가 나옵니다. 속임수라는 뜻은 아닙니다.",
  };
}

function checkPrivacyBrowser(raw: FingerprintData, probes: Probes): CheckResult {
  const isFirefox = /Firefox\//.test(uaOf(raw));
  // 지문 저항 모드는 시간대를 고정하고 화면 크기를 창 크기로 답한다
  const resistsFingerprinting =
    isFirefox &&
    ["UTC", "Atlantic/Reykjavik"].includes(text(raw.timing.timezone)) &&
    raw.screen.width === raw.screen.innerWidth &&
    raw.screen.height === raw.screen.innerHeight;
  const detected = probes.isBrave
    ? "Brave"
    : resistsFingerprinting
      ? "Firefox 지문 저항 모드 (Tor 브라우저 포함)"
      : null;
  return {
    id: "privacy-browser",
    group: "environment",
    title: "프라이버시 강화 브라우저",
    status: detected ? "notice" : "pass",
    measured: detected ?? "해당 특성 없음",
    expected: "해당 특성 없음",
    why: "이런 브라우저는 일부 값을 일부러 흐리게 답하므로 위 결과가 실제 기기와 다를 수 있습니다.",
  };
}

/**
 * 브라우저 시간대와 IP 위치의 시차를 비교한다. IP 조회가 끝난 뒤에야 할 수 있어 따로 둔다.
 * 여행 중이거나 회사 VPN을 쓰는 정상 방문자도 다를 수 있어 참고로만 표시한다.
 */
export function checkIPTimezone(
  raw: FingerprintData,
  ipTimezone: string | null,
  unknownReason: string,
  now = new Date()
): CheckResult {
  const actual = raw.timing.timezoneOffset;
  const ipOffset = ipTimezone ? offsetOfTimezone(ipTimezone, now) : null;
  const comparable = ipOffset !== null && typeof actual === "number";
  return {
    id: "ip-timezone",
    group: "consistency",
    title: "브라우저 시간대와 IP 위치",
    status: !comparable ? "unknown" : ipOffset === actual ? "pass" : "notice",
    measured: comparable
      ? `브라우저 ${formatOffset(actual)} / IP ${ipTimezone} ${formatOffset(ipOffset)}`
      : unknownReason,
    expected: "같은 시차",
    why: "VPN이나 프록시를 쓰면 IP 위치만 바뀌어 시차가 달라집니다. 여행 중일 때도 다를 수 있습니다.",
  };
}

export function countByStatus(checks: CheckResult[]): Record<CheckStatus, number> {
  const counts = { pass: 0, flag: 0, notice: 0, unknown: 0 };
  for (const check of checks) counts[check.status]++;
  return counts;
}
