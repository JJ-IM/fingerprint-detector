/** User-Agent와 Client Hints에서 사람이 읽을 이름을 만든다 */

export interface ClientHints {
  brands?: Array<{ brand: string; version: string }>;
  mobile?: boolean;
  platform?: string;
  platformVersion?: string;
  fullVersionList?: Array<{ brand: string; version: string }>;
}

export type OSFamily =
  | "windows"
  | "macos"
  | "ios"
  | "android"
  | "chromeos"
  | "linux";

export function osFamilyFromUA(ua: string): OSFamily | null {
  if (/iPhone|iPad|iPod/.test(ua)) return "ios";
  if (/Android/.test(ua)) return "android";
  if (/Windows/.test(ua)) return "windows";
  if (/CrOS/.test(ua)) return "chromeos";
  if (/Macintosh|Mac OS X/.test(ua)) return "macos";
  if (/Linux|X11/.test(ua)) return "linux";
  return null;
}

// 파생 브라우저도 "Chrome/", "Safari/"를 함께 적으므로 고유 표기를 먼저 본다
const BROWSERS: Array<[pattern: RegExp, name: string]> = [
  [/KAKAOTALK[ /](\d+)/, "카카오톡 인앱 브라우저"],
  [/NAVER\(inapp;.*?; (\d+)/, "네이버 앱 인앱 브라우저"],
  [/Whale\/(\d+)/, "Whale"],
  [/SamsungBrowser\/(\d+)/, "Samsung Internet"],
  [/(?:OPR|OPT|OPiOS)\/(\d+)/, "Opera"],
  [/Vivaldi\/(\d+)/, "Vivaldi"],
  [/Edg(?:A|iOS)?\/(\d+)/, "Edge"],
  [/(?:Firefox|FxiOS)\/(\d+)/, "Firefox"],
  [/HeadlessChrome\/(\d+)/, "Headless Chrome"],
  [/(?:Chrome|CriOS)\/(\d+)/, "Chrome"],
  [/Version\/(\d+).*Safari\//, "Safari"],
];

export function getBrowserName(ua: string, isBrave = false): string {
  for (const [pattern, name] of BROWSERS) {
    const match = ua.match(pattern);
    if (match) return `${isBrave && name === "Chrome" ? "Brave" : name} ${match[1]}`;
  }
  return "알 수 없음";
}

export function getOSName(
  ua: string,
  hints: ClientHints | null | undefined,
  maxTouchPoints = 0
): string {
  const family = osFamilyFromUA(ua);
  const hintVersion = hints?.platformVersion ?? "";
  const hintMajor = parseInt(hintVersion, 10);

  switch (family) {
    case "windows":
      // UA는 Windows 11에서도 "NT 10.0"이라 Client Hints로만 구분할 수 있다
      if (hints?.platform === "Windows" && hintMajor >= 13) return "Windows 11";
      if (hints?.platform === "Windows" && hintMajor >= 1) return "Windows 10";
      return /Windows NT 10/.test(ua) ? "Windows 10 또는 11" : "Windows";
    case "macos":
      // iPad는 기본으로 Mac인 것처럼 답하지만 Mac에는 터치스크린이 없다
      if (maxTouchPoints > 1) return "iPadOS";
      // UA의 macOS 버전은 10_15_7로 고정돼 있어 쓰지 않는다
      return hintMajor ? `macOS ${trimVersion(hintVersion)}` : "macOS";
    case "ios": {
      const safari = Number(ua.match(/Version\/(\d+)/)?.[1]);
      // Safari 26부터 UA의 OS 버전이 고정됐고, iOS와 Safari의 주 버전은 같다
      if (safari >= 26) return `iOS ${safari}`;
      const os = ua.match(/OS (\d+)_(\d+)/);
      return os ? `iOS ${os[1]}.${os[2]}` : "iOS";
    }
    case "android": {
      if (hintMajor) return `Android ${hintMajor}`;
      const version = ua.match(/Android (\d+)/)?.[1];
      // "Android 10; K"는 Chrome이 버전을 숨길 때 쓰는 고정 문구
      return version && !/Android 10; K\)/.test(ua) ? `Android ${version}` : "Android";
    }
    case "chromeos":
      return "ChromeOS";
    case "linux":
      return "Linux";
    default:
      return "알 수 없음";
  }
}

const trimVersion = (version: string) => version.replace(/(\.0)+$/, "");
