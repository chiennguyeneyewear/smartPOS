// Kỳ đang xem và kỳ đem ra so của trang Tổng quan. So theo lịch, đúng cách chủ cửa hàng nghĩ:
// tháng này với cùng ngày tháng trước, năm này với cùng ngày năm ngoái, hoặc hai tháng bất kỳ.
import { getPeriodRange, type PeriodPreset } from "@/lib/period-presets";

export type DemoPreset = PeriodPreset | "compare";

export interface Comparison {
  from: Date;
  to: Date;
  previousFrom: Date;
  previousTo: Date;
  name: string;
  previousName: string;
  // Đang xem tháng chưa hết thì cả hai bên cùng cắt ở ngày này, để so cho công bằng.
  upToDay?: number;
}

const pad = (n: number) => String(n).padStart(2, "0");
export const monthKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
const daysIn = (year: number, month: number) => new Date(year, month + 1, 0).getDate();

// Từ ngày 1 đến hết tháng, hoặc đến ngày lastDay nếu có. month tính từ 0, được phép âm.
function monthRange(year: number, month: number, lastDay?: number) {
  const from = new Date(year, month, 1);
  const total = daysIn(from.getFullYear(), from.getMonth());
  const day = Math.min(lastDay ?? total, total);
  return { from, to: new Date(from.getFullYear(), from.getMonth(), day, 23, 59, 59, 999) };
}

function monthOf(key: string, lastDay?: number) {
  const [year, month] = key.split("-").map(Number);
  return monthRange(year!, month! - 1, lastDay);
}

export function monthName(key: string) {
  const [year, month] = key.split("-").map(Number);
  return `Tháng ${month}/${year}`;
}

// 24 tháng gần nhất, mới nhất trước.
export function recentMonths() {
  const now = new Date();
  return Array.from({ length: 24 }, (_, i) => monthKey(new Date(now.getFullYear(), now.getMonth() - i, 1)));
}

export function getComparison(
  preset: DemoPreset,
  custom: { from: string; to: string },
  months: { a: string; b: string },
): Comparison {
  const now = new Date();

  if (preset === "compare") {
    const current = monthKey(now);
    const upToDay = months.a === current || months.b === current ? now.getDate() : undefined;
    const a = monthOf(months.a, upToDay);
    const b = monthOf(months.b, upToDay);
    return {
      from: a.from,
      to: a.to,
      previousFrom: b.from,
      previousTo: b.to,
      name: monthName(months.a),
      previousName: monthName(months.b),
      upToDay,
    };
  }

  const { from, to } = getPeriodRange(preset, custom);
  const y = from.getFullYear();
  const m = from.getMonth();
  const result = (previous: { from: Date; to: Date }, name: string, previousName: string): Comparison => ({
    from,
    to,
    previousFrom: previous.from,
    previousTo: previous.to,
    name,
    previousName,
  });

  if (preset === "this_month") {
    const monthIsOver = to.getDate() === daysIn(y, m);
    return result(monthRange(y, m - 1, monthIsOver ? undefined : to.getDate()), "Tháng này", "Tháng trước");
  }
  if (preset === "last_month") {
    const previous = monthRange(y, m - 1);
    return result(previous, `Tháng ${m + 1}`, `Tháng ${previous.from.getMonth() + 1}`);
  }
  if (preset === "this_year") {
    const sameDay = monthRange(y - 1, to.getMonth(), to.getDate()).to;
    return result({ from: new Date(y - 1, 0, 1), to: sameDay }, "Năm này", "Năm ngoái");
  }

  // Các kỳ còn lại: đoạn dài bằng nhau ngay trước đó.
  const previousTo = new Date(from.getTime() - 1);
  const previousFrom = new Date(previousTo.getTime() - (to.getTime() - from.getTime()));
  const names: Partial<Record<DemoPreset, [string, string]>> = {
    today: ["Hôm nay", "Hôm qua"],
    yesterday: ["Hôm qua", "Hôm kia"],
    last_7_days: ["7 ngày này", "7 ngày trước đó"],
  };
  const [name, previousName] = names[preset] ?? ["Kỳ đã chọn", "Kỳ trước"];
  return result({ from: previousFrom, to: previousTo }, name, previousName);
}
