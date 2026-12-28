// Ý tưởng "Giờ đông khách": bốn tuần gần nhất, ô càng đậm càng nhiều đơn. Dùng để xếp người trực.
// Bản mẫu cộng ngay trên máy từ danh sách đơn; nếu làm thật thì nên để máy chủ cộng sẵn cho nhẹ.
import { useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { useInvoices } from "@/features/sales/hooks";
import { cn } from "@/lib/utils";

const DAYS = ["Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy", "Chủ nhật"];
const SHORT = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
const FIRST_HOUR = 8;
const LAST_HOUR = 21;
const HOURS = Array.from({ length: LAST_HOUR - FIRST_HOUR + 1 }, (_, i) => FIRST_HOUR + i);
const WEEKS = 4;

// Giờ Việt Nam, không phụ thuộc giờ cài trên máy.
const vietnam = (iso: string) => new Date(new Date(iso).getTime() + 7 * 3600_000);

export function RhythmCard({ branchId }: { branchId?: string }) {
  const [range] = useState(() => {
    const to = new Date();
    return { from: new Date(to.getTime() - WEEKS * 7 * 86_400_000).toISOString(), to: to.toISOString() };
  });
  const { data } = useInvoices({ status: "COMPLETED", ...range });
  const [picked, setPicked] = useState<{ day: number; hour: number } | null>(null);

  const { grid, max, total, best, quiet } = useMemo(() => {
    const grid = DAYS.map(() => HOURS.map(() => 0));
    let total = 0;
    for (const inv of data ?? []) {
      if (branchId && inv.branchId !== branchId) continue;
      const at = vietnam(inv.completedAt ?? inv.createdAt);
      const day = (at.getUTCDay() + 6) % 7;
      const hour = Math.min(LAST_HOUR, Math.max(FIRST_HOUR, at.getUTCHours()));
      grid[day]![hour - FIRST_HOUR]! += 1;
      total += 1;
    }
    let best = { day: 0, hour: FIRST_HOUR, n: -1 };
    grid.forEach((row, day) => row.forEach((n, i) => n > best.n && (best = { day, hour: FIRST_HOUR + i, n })));
    const perDay = grid.map((row) => row.reduce((a, b) => a + b, 0));
    const quiet = perDay.indexOf(Math.min(...perDay));
    return { grid, total, best, quiet, max: Math.max(1, best.n) };
  }, [data, branchId]);

  const shown = picked
    ? `${DAYS[picked.day]}, ${picked.hour} đến ${picked.hour + 1} giờ: ${grid[picked.day]![picked.hour - FIRST_HOUR]} đơn`
    : total
      ? `Đông nhất ${DAYS[best.day]} khoảng ${best.hour} giờ. Ngày vắng nhất là ${DAYS[quiet]}`
      : "Chưa có đơn trong bốn tuần này";

  return (
    <Card className="rounded-xl p-5 max-md:p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-[15px] font-medium leading-5">Giờ đông khách</h2>
        <span className="shrink-0 text-xs text-muted-foreground">
          {data ? `${total} đơn trong ${WEEKS} tuần` : "Đang tải…"}
        </span>
      </div>
      <p className="mt-1 min-h-10 text-sm text-muted-foreground sm:min-h-5">{data ? shown : ""}</p>
      <div className="mt-3 space-y-[3px]" style={{ ["--hours" as string]: HOURS.length }} onMouseLeave={() => setPicked(null)}>
        {grid.map((row, day) => (
          <div key={day} className="heat">
            <span className="text-xs leading-[22px] text-muted-foreground">{SHORT[day]}</span>
            {row.map((n, i) => (
              <button
                key={i}
                type="button"
                aria-label={`${DAYS[day]} ${HOURS[i]} giờ: ${n} đơn`}
                onMouseEnter={() => setPicked({ day, hour: HOURS[i]! })}
                onFocus={() => setPicked({ day, hour: HOURS[i]! })}
                onClick={() => setPicked({ day, hour: HOURS[i]! })}
                className="heat-cell"
                style={{ ["--heat" as string]: n === 0 ? 0.06 : 0.18 + 0.82 * (n / max) }}
              />
            ))}
          </div>
        ))}
        <div className="heat text-[11px] tabular-nums text-muted-foreground" aria-hidden="true">
          <span />
          {HOURS.map((h, i) => (
            <span key={h} className={cn("text-center", i % 2 === 1 && "invisible sm:visible")}>
              {h}h
            </span>
          ))}
        </div>
      </div>
    </Card>
  );
}
