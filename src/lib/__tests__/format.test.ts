import { describe, expect, it } from "vitest";
import { getExposedSignals } from "../exposure";
import { combineIdentifiers } from "../fingerprint-enhanced";
import { checkMissing, checkSuspicious, formatValue, searchableText } from "../utils";
import { windowsChrome } from "./fixtures";

describe("formatValue", () => {
  it("객체 배열을 [object Object]로 보여주지 않는다", () => {
    expect(formatValue([{ name: "PDF Viewer", filename: "x" }])).toBe("PDF Viewer");
    expect(formatValue([{ brand: "Chromium", version: "143" }])).toBe("Chromium 143");
    expect(formatValue([{ type: "application/pdf", suffixes: "pdf" }])).toBe("application/pdf");
    expect(formatValue({ mobile: false, model: "" })).toBe("mobile: false · model: N/A");
  });

  it("형식화 배열과 0을 그대로 보여준다", () => {
    expect(formatValue(new Int32Array([8192, 8192]))).toBe("8192, 8192");
    expect(formatValue(0)).toBe("0");
  });
});

describe("값 상태", () => {
  it("비어 있는 것이 정상인 항목은 누락이 아니다", () => {
    expect(checkMissing("vendorSub", "")).toBe(false);
    expect(checkMissing("doNotTrack", null)).toBe(false);
    expect(checkMissing("audioHash", null)).toBe(true);
    expect(checkMissing("chargingTime", 0)).toBe(false);
  });

  it("객체 안쪽의 자동화 이름도 찾는다", () => {
    expect(checkSuspicious("brands", [{ brand: "HeadlessChrome", version: "143" }])).toBe(true);
    expect(checkSuspicious("webdriver", false)).toBe(false);
    expect(searchableText([{ name: "PDF", filename: "internal-pdf-viewer" }])).toContain("internal");
  });
});

describe("식별 신호", () => {
  it("읽지 못한 신호는 노출로 세지 않는다", () => {
    const count = (raw: Parameters<typeof windowsChrome>[0]) =>
      getExposedSignals(windowsChrome(raw)).filter((s) => s.exposed).length;
    const all = count({});
    expect(count({ audio: { audioHash: null } })).toBe(all - 1);
    // 터치 지점 0개도 읽은 값이다
    expect(getExposedSignals(windowsChrome()).find((s) => s.id === "touch")?.exposed).toBe(true);
  });
});

describe("통합 해시 입력", () => {
  const base = combineIdentifiers(windowsChrome(), "id");

  it("Canvas·오디오·글꼴이 바뀌면 달라진다", () => {
    expect(combineIdentifiers(windowsChrome({ canvas: { hash: "zz" } }), "id")).not.toBe(base);
    expect(combineIdentifiers(windowsChrome({ audio: { audioHash: "zz" } }), "id")).not.toBe(base);
    expect(combineIdentifiers(windowsChrome({ fonts: { detectedFonts: [] } }), "id")).not.toBe(base);
  });

  it("화면 회전과 창 크기에는 바뀌지 않는다", () => {
    expect(
      combineIdentifiers(windowsChrome({ screen: { width: 1080, height: 1920, innerWidth: 500 } }), "id")
    ).toBe(base);
  });
});
