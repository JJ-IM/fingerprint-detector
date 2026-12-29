"use client";

import { useEffect, useRef } from "react";
import { renderRidges } from "@/lib/ridge-print";
import { useIsDark } from "@/lib/theme";
import { cn } from "@/lib/utils";

const SIZES = {
  large: { width: 330, height: 429, ridges: 13, minutiae: 9 },
  small: { width: 100, height: 130, ridges: 7, minutiae: 4 },
};

/** 값에서 만든 무늬. 정보를 더하지 않는 장식이라 보조 기술에는 숨긴다 */
export function RidgePrint({
  source,
  size = "small",
  className,
}: {
  source: string;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const isDark = useIsDark();
  const { width, height } = SIZES[size];

  useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;

    const draw = () => {
      const ink = renderRidges(source, SIZES[size]);
      const [r, g, b] = isDark ? [227, 233, 227] : [23, 32, 28];
      const image = context.createImageData(width, height);
      const { data } = image;
      for (let i = 0, at = 0; i < ink.length; i++, at += 4) {
        data[at] = r;
        data[at + 1] = g;
        data[at + 2] = b;
        data[at + 3] = ink[i];
      }
      context.putImageData(image, 0, 0);
    };
    // 하나씩 다른 작업으로 나눠, 무늬를 그리느라 글자가 늦게 나오지 않게 한다
    const timer = setTimeout(draw);
    return () => clearTimeout(timer);
  }, [source, size, width, height, isDark]);

  return (
    <canvas
      ref={ref}
      width={width}
      height={height}
      aria-hidden
      className={cn("block", className)}
    />
  );
}
