import type { Probes } from "../probes";
import type { FingerprintData } from "../types";

type Overrides = { [K in keyof FingerprintData]?: Record<string, unknown> };

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36";

/** 값이 모두 맞아떨어지는 평범한 Windows 11 Chrome */
export function windowsChrome(over: Overrides = {}): FingerprintData {
  const base: Record<string, Record<string, unknown>> = {
    navigator: {
      userAgent: UA,
      userAgentData: {
        brands: [
          { brand: "Google Chrome", version: "143" },
          { brand: "Chromium", version: "143" },
        ],
        mobile: false,
        platform: "Windows",
        platformVersion: "15.0.0",
      },
      platform: "Win32",
      vendorSub: "",
      language: "ko-KR",
      languages: ["ko-KR", "ko", "en-US"],
      maxTouchPoints: 0,
      pdfViewerEnabled: true,
      hardwareConcurrency: 12,
      deviceMemory: 16,
      webdriver: false,
      doNotTrack: null,
    },
    screen: {
      width: 1920, height: 1080, availWidth: 1920, availHeight: 1032,
      innerWidth: 1903, innerHeight: 945, colorDepth: 24, devicePixelRatio: 1.25,
    },
    hardware: { hardwareConcurrency: 12, deviceMemory: 16, maxTouchPoints: 0 },
    webgl: {
      supported: true,
      renderer: "WebKit WebGL",
      unmaskedRenderer: "ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11)",
    },
    canvas: { supported: true, hash: "aa" },
    audio: { supported: true, audioHash: "bb" },
    fonts: { detectedFonts: ["Arial", "Malgun Gothic"] },
    plugins: { plugins: [{ name: "PDF Viewer" }], pluginsCount: 5 },
    storage: {},
    network: {},
    permissions: {},
    features: {},
    timing: { timezone: "Asia/Seoul", timezoneOffset: -540, timerPrecision: 0.1 },
    media: {},
    clientHints: { platformVersion: "15.0.0" },
  };
  for (const [key, value] of Object.entries(over)) {
    base[key] = { ...base[key], ...value };
  }
  return base as FingerprintData;
}

export function cleanProbes(over: Partial<Probes> = {}): Probes {
  return {
    replacedNatives: [],
    overriddenNavigatorProps: [],
    automationGlobals: [],
    canvasAlteredPixels: 0,
    canvasRepeatable: true,
    hasWindowChrome: true,
    isBrave: false,
    worker: { userAgent: UA, platform: "Win32", language: "ko-KR", hardwareConcurrency: 12 },
    ...over,
  };
}
