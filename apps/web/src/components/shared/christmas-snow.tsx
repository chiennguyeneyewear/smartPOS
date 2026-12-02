import { useMemo } from "react";
import { useChristmasOn } from "@/lib/christmas";

const FLAKE_COUNT = 22;

/** Tuyết rơi nhẹ phủ lên trang. Không bắt chuột, không in ra giấy, tắt khi máy bật "giảm chuyển động". */
export function ChristmasSnow() {
  const on = useChristmasOn();

  const flakes = useMemo(
    () =>
      Array.from({ length: FLAKE_COUNT }, (_, i) => {
        // Số giả ngẫu nhiên cố định theo vị trí để mỗi lần vẽ lại không bị nhảy.
        const r1 = (Math.sin(i * 12.9898) * 43758.5453) % 1;
        const r2 = (Math.sin(i * 78.233) * 12345.6789) % 1;
        const a = Math.abs(r1);
        const b = Math.abs(r2);
        return {
          left: `${((i + a) / FLAKE_COUNT) * 100}%`,
          size: 10 + Math.round(b * 10),
          duration: 9 + Math.round(a * 9),
          delay: -Math.round(b * 16),
          drift: Math.round((a - 0.5) * 60),
        };
      }),
    [],
  );

  if (!on) return null;

  return (
    <div aria-hidden="true" className="christmas-snow pointer-events-none fixed inset-0 z-40 overflow-hidden print:hidden">
      {flakes.map((f, i) => (
        <span
          key={i}
          className="christmas-flake"
          style={{
            left: f.left,
            fontSize: f.size,
            animationDuration: `${f.duration}s`,
            animationDelay: `${f.delay}s`,
            ["--drift" as string]: `${f.drift}px`,
          }}
        >
          ❄
        </span>
      ))}
    </div>
  );
}
