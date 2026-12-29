/**
 * 문자열을 지문 무늬로 바꾼다. 같은 문자열은 항상 같은 무늬가 된다.
 *
 * 실제 지문 합성에 쓰는 방식처럼, 전체 흐름(고리형·소용돌이형·활형)을 만드는 거리장에
 * 융선이 갈라지는 지점을 위상 특이점으로 더한 뒤 cos로 융선을 그린다.
 */

export interface RidgeOptions {
  width: number;
  height: number;
  /** 중심에서 가장자리까지의 융선 수 */
  ridges: number;
  minutiae: number;
}

function seedFrom(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  }
  return hash >>> 0;
}

function createRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const smoothstep = (from: number, to: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** 픽셀마다 잉크 농도(0-255) */
export function renderRidges(source: string, options: RidgeOptions): Uint8ClampedArray {
  const { width, height, ridges, minutiae } = options;
  const random = createRandom(seedFrom(source));
  const between = (min: number, max: number) => min + random() * (max - min);

  const kind = random();
  const coreX = between(-0.12, 0.12);
  const coreY = between(-0.3, 0);
  const lean = (random() < 0.5 ? -1 : 1) * between(0.35, 0.75);
  const spiral = random() < 0.5 ? -1 : 1;
  const squash = between(0.72, 0.92);
  const archHeight = between(0.45, 0.7);
  const wave = [between(0, 6.28), between(0, 6.28), between(0, 6.28), between(0, 6.28)];
  const waveSize = between(0.03, 0.07);
  const splits = Array.from({ length: minutiae }, () => ({
    x: between(-0.75, 0.75),
    y: between(-0.95, 1.05),
    sign: random() < 0.5 ? -1 : 1,
  }));

  const flow = (x: number, y: number): number => {
    const dx = x - coreX;
    const dy = y - coreY;
    if (kind < 0.35) {
      // 소용돌이형
      return ridges * Math.hypot(dx, dy * squash) + (spiral * Math.atan2(dy, dx)) / (2 * Math.PI);
    }
    if (kind < 0.88) {
      // 고리형: 중심에서 아래로 비스듬히 뻗는 선까지의 거리
      const along = Math.max(0, (dx * lean + dy) / (lean * lean + 1));
      return ridges * Math.hypot(dx - along * lean, dy - along);
    }
    // 활형
    return ridges * (y + archHeight * Math.exp(-dx * dx * 4) * smoothstep(1.3, -0.4, y));
  };

  const ink = new Uint8ClampedArray(width * height);
  for (let row = 0; row < height; row++) {
    const v = (row / height) * 2.6 - 1.3;
    for (let col = 0; col < width; col++) {
      const u = (col / width) * 2 - 1;
      const edge = (u / 0.94) ** 2 + (v / 1.24) ** 2 + 0.05 * Math.sin(5 * u + 4 * v + wave[0]);
      if (edge >= 1) continue;

      const x = u + waveSize * Math.sin(3.1 * v + wave[1]) + 0.02 * Math.sin(9 * v + wave[2]);
      const y = v + waveSize * Math.sin(3.7 * u + wave[3]);
      const phase = 2 * Math.PI * flow(x, y);
      // cos(phase ± 각 특이점의 편각). 편각을 atan2로 구하는 대신 복소수를 곱해 빠르게 더한다
      let re = Math.cos(phase);
      let im = Math.sin(phase);
      for (const split of splits) {
        const dx = x - split.x;
        const dy = split.sign * (y - split.y);
        const nextRe = re * dx - im * dy;
        im = re * dy + im * dx;
        re = nextRe;
      }
      const ridge = re / (Math.sqrt(re * re + im * im) || 1);
      const pressure = 0.18 * Math.sin(2.3 * u + wave[2]) * Math.sin(1.9 * v + wave[3]);
      ink[row * width + col] =
        255 * smoothstep(-0.25 + pressure, 0.3 + pressure, ridge) * smoothstep(1, 0.86, edge);
    }
  }
  return ink;
}
