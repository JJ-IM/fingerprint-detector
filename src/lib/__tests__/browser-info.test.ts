import { describe, expect, it } from "vitest";
import { getBrowserName, getOSName } from "../browser-info";

const CHROME = "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0";

describe("getBrowserName", () => {
  it.each([
    [`Mozilla/5.0 (Windows NT 10.0; Win64; x64) ${CHROME} Safari/537.36`, "Chrome 143"],
    [`Mozilla/5.0 (Windows NT 10.0; Win64; x64) ${CHROME} Safari/537.36 Edg/143.0.0.0`, "Edge 143"],
    [`Mozilla/5.0 (Windows NT 10.0; Win64; x64) ${CHROME} Whale/4.35.351.12 Safari/537.36`, "Whale 4"],
    [`Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/29.0 Chrome/136.0.0.0 Mobile Safari/537.36`, "Samsung Internet 29"],
    [`Mozilla/5.0 (Windows NT 10.0; Win64; x64) ${CHROME} Safari/537.36 OPR/127.0.0.0`, "Opera 127"],
    ["Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/143.0.0.0 Mobile/15E148 Safari/604.1", "Chrome 143"],
    ["Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15", "Safari 18"],
    ["", "알 수 없음"],
  ])("%s", (ua, expected) => expect(getBrowserName(ua)).toBe(expected));

  it("Brave는 UA에 드러나지 않아 따로 알려준다", () => {
    expect(getBrowserName(`Mozilla/5.0 ${CHROME} Safari/537.36`, true)).toBe("Brave 143");
  });
});

describe("getOSName", () => {
  const WIN = "Mozilla/5.0 (Windows NT 10.0; Win64; x64)";
  const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)";

  it("Windows 11은 Client Hints가 있을 때만 단정한다", () => {
    expect(getOSName(WIN, { platform: "Windows", platformVersion: "15.0.0" })).toBe("Windows 11");
    expect(getOSName(WIN, { platform: "Windows", platformVersion: "10.0.0" })).toBe("Windows 10");
    expect(getOSName(WIN, null)).toBe("Windows 10 또는 11");
  });

  it("iPhone을 macOS로 표시하지 않는다", () => {
    expect(getOSName("Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X)", null, 5)).toBe("iOS 17.5");
    expect(
      getOSName("Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) Version/26.0 Mobile/15E148 Safari/604.1", null, 5)
    ).toBe("iOS 26");
  });

  it("고정된 UA 버전을 실제 버전처럼 보여주지 않는다", () => {
    expect(getOSName(MAC, null)).toBe("macOS");
    expect(getOSName(MAC, { platform: "macOS", platformVersion: "26.1.0" })).toBe("macOS 26.1");
    expect(getOSName(MAC, null, 5)).toBe("iPadOS");
    expect(getOSName("Mozilla/5.0 (Linux; Android 10; K)", null, 5)).toBe("Android");
    expect(getOSName("Mozilla/5.0 (Linux; Android 10; K)", { platformVersion: "16.0.0" }, 5)).toBe("Android 16");
  });
});
