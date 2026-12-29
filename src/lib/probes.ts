/**
 * 원시 데이터에는 없지만 점검에 필요한 값을 브라우저에서 직접 재는 곳.
 * 판정은 하지 않는다. 판정은 checks.ts의 순수 함수가 한다.
 */

export interface WorkerNavigator {
  userAgent: string;
  platform: string;
  language: string;
  hardwareConcurrency: number;
}

export interface Probes {
  /** 네이티브 코드가 아닌 것으로 바뀐 내장 함수·속성 */
  replacedNatives: string[];
  /** navigator 객체에 직접 덮어쓴 속성. 정상이라면 모두 프로토타입에 있다 */
  overriddenNavigatorProps: string[];
  /** 자동화 도구가 남기는 전역 변수 */
  automationGlobals: string[];
  /** 단색으로 칠한 뒤 다시 읽었을 때 값이 다른 픽셀 수. 측정 불가면 null */
  canvasAlteredPixels: number | null;
  /** 같은 그림을 두 번 그린 결과가 같은지. 측정 불가면 null */
  canvasRepeatable: boolean | null;
  hasWindowChrome: boolean;
  isBrave: boolean;
  /** 웹 워커 안에서 읽은 navigator. 워커를 만들 수 없으면 null */
  worker: WorkerNavigator | null;
}

export async function runProbes(): Promise<Probes> {
  return {
    replacedNatives: findReplacedNatives(),
    overriddenNavigatorProps: Object.getOwnPropertyNames(navigator),
    automationGlobals: findAutomationGlobals(),
    ...probeCanvas(),
    hasWindowChrome: "chrome" in window,
    isBrave: "brave" in navigator,
    worker: await readWorkerNavigator(),
  };
}

function findReplacedNatives(): string[] {
  const targets: Array<[string, object | undefined, string[]]> = [
    [
      "Navigator",
      window.Navigator?.prototype,
      ["userAgent", "platform", "languages", "hardwareConcurrency", "deviceMemory", "webdriver", "plugins", "mimeTypes"],
    ],
    [
      "Screen",
      window.Screen?.prototype,
      ["width", "height", "colorDepth", "pixelDepth", "availWidth", "availHeight"],
    ],
    ["HTMLCanvasElement", window.HTMLCanvasElement?.prototype, ["getContext", "toDataURL", "toBlob"]],
    ["CanvasRenderingContext2D", window.CanvasRenderingContext2D?.prototype, ["getImageData"]],
    [
      "WebGLRenderingContext",
      window.WebGLRenderingContext?.prototype,
      ["getParameter", "getExtension", "getSupportedExtensions"],
    ],
    ["AudioBuffer", window.AudioBuffer?.prototype, ["getChannelData"]],
    ["Date", Date.prototype, ["getTimezoneOffset", "toLocaleString"]],
    ["Intl.DateTimeFormat", Intl.DateTimeFormat.prototype, ["resolvedOptions"]],
  ];

  const replaced: string[] = [];
  for (const [name, proto, props] of targets) {
    if (!proto) continue;
    for (const prop of props) {
      const descriptor = Object.getOwnPropertyDescriptor(proto, prop);
      const fn = descriptor?.get ?? descriptor?.value;
      if (typeof fn !== "function") continue;
      if (!Function.prototype.toString.call(fn).includes("[native code]")) {
        replaced.push(`${name}.${prop}`);
      }
    }
  }
  return replaced;
}

// "driver" 같은 넓은 부분 문자열로 찾으면 무관한 변수까지 걸리므로 알려진 이름만 본다
const AUTOMATION_GLOBALS = [
  /^\$?cdc_[a-zA-Z0-9]+_/,
  /^__(webdriver|selenium|driver|fxdriver)_(evaluate|unwrapped|script_fn)/,
  /^__webdriver_script_/,
  /^_Selenium_IDE_Recorder$/,
  /^(_phantom|callPhantom|phantom)$/,
  /^__nightmare$/,
  /^domAutomation(Controller)?$/,
  /^__(playwright|pw)_*[a-zA-Z]*/,
];

function findAutomationGlobals(): string[] {
  const names = [
    ...Object.getOwnPropertyNames(window),
    ...Object.getOwnPropertyNames(document),
  ];
  return names.filter((name) => AUTOMATION_GLOBALS.some((p) => p.test(name)));
}

function probeCanvas(): Pick<Probes, "canvasAlteredPixels" | "canvasRepeatable"> {
  try {
    return {
      canvasAlteredPixels: countAlteredPixels(),
      canvasRepeatable: drawSample() === drawSample(),
    };
  } catch {
    return { canvasAlteredPixels: null, canvasRepeatable: null };
  }
}

function countAlteredPixels(): number | null {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 32;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.fillStyle = "rgb(60, 110, 180)";
  ctx.fillRect(0, 0, 32, 32);
  const { data } = ctx.getImageData(0, 0, 32, 32);
  let altered = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i] !== 60 || data[i + 1] !== 110 || data[i + 2] !== 180 || data[i + 3] !== 255) {
      altered++;
    }
  }
  return altered;
}

function drawSample(): string {
  const canvas = document.createElement("canvas");
  canvas.width = 120;
  canvas.height = 30;
  const ctx = canvas.getContext("2d")!;
  ctx.font = "16px Arial";
  ctx.fillStyle = "#069";
  ctx.fillText("repeat 반복 ☂", 4, 20);
  return canvas.toDataURL();
}

function readWorkerNavigator(): Promise<WorkerNavigator | null> {
  return new Promise((resolve) => {
    let worker: Worker | undefined;
    let url = "";
    const finish = (value: WorkerNavigator | null) => {
      worker?.terminate();
      URL.revokeObjectURL(url);
      resolve(value);
    };
    try {
      const source =
        "const n=navigator;postMessage({userAgent:n.userAgent,platform:n.platform,language:n.language,hardwareConcurrency:n.hardwareConcurrency})";
      url = URL.createObjectURL(new Blob([source], { type: "text/javascript" }));
      worker = new Worker(url);
      worker.onmessage = (event) => finish(event.data);
      worker.onerror = () => finish(null);
      setTimeout(() => finish(null), 1500);
    } catch {
      finish(null);
    }
  });
}
