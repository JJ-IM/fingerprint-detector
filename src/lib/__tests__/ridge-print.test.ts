import { describe, expect, it } from "vitest";
import { renderRidges } from "../ridge-print";

const options = { width: 60, height: 78, ridges: 7, minutiae: 4 };

describe("renderRidges", () => {
  it("같은 값은 같은 무늬, 다른 값은 다른 무늬가 된다", () => {
    const a = renderRidges("3ada2b40", options);
    expect(renderRidges("3ada2b40", options)).toEqual(a);
    expect(renderRidges("3ada2b41", options)).not.toEqual(a);
  });

  it("어떤 값이든 빈 그림이나 꽉 찬 그림이 되지 않는다", () => {
    for (let i = 0; i < 40; i++) {
      const ink = renderRidges(`value-${i}`, options);
      const covered = ink.filter((v) => v > 128).length / ink.length;
      expect(covered).toBeGreaterThan(0.2);
      expect(covered).toBeLessThan(0.6);
    }
  });
});
