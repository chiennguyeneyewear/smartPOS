// Các mảnh dùng chung cho mọi trang báo cáo, để trang nào đọc cũng giống nhau.
import type { ReactNode } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn, formatCurrency } from "@/lib/utils";
import { PERIOD_PRESET_OPTIONS, type PeriodPreset } from "@/lib/period-presets";

// 2026-12-28 → 28/12/2026
export const vnDate = (period: string) => period.split("-").reverse().join("/");

// số trên trục biểu đồ: 2,5 tr thay cho 2500k
const shortMoney = (value: number) => {
  const short = (n: number) => n.toLocaleString("vi-VN", { maximumFractionDigits: 1 });
  if (Math.abs(value) >= 1e9) return `${short(value / 1e9)} tỷ`;
  if (Math.abs(value) >= 1e6) return `${short(value / 1e6)} tr`;
  return value ? `${short(value / 1e3)}k` : "0";
};

export function PeriodSelect({ value, onChange }: { value: PeriodPreset; onChange: (value: PeriodPreset) => void }) {
  return (
    <Select value={value} onValueChange={(v) => onChange(v as PeriodPreset)}>
      <SelectTrigger aria-label="Kỳ báo cáo" className="w-full bg-card md:w-48">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {PERIOD_PRESET_OPTIONS.filter((o) => o.value !== "custom").map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export interface Stat {
  label: string;
  value: ReactNode;
  tone?: "danger" | "success";
}

// một dải số liền nhau thay cho nhiều thẻ rời
export function StatStrip({ items }: { items: Stat[] }) {
  return (
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border md:flex">
      {items.map((item) => (
        <div key={item.label} className="bg-card px-4 py-3 md:flex-1 [&:last-child:nth-child(odd)]:col-span-2">
          <dt className="text-xs text-muted-foreground">{item.label}</dt>
          <dd
            className={cn(
              "text-xl font-semibold tabular-nums",
              item.tone === "danger" && "text-destructive",
              item.tone === "success" && "text-success",
            )}
          >
            {item.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="min-w-0 rounded-lg border bg-card">
      <h2 className="border-b px-4 py-2.5 text-sm font-semibold">{title}</h2>
      {children}
    </section>
  );
}

// cột đầu canh trái, các cột số canh phải; rows chưa có nghĩa là đang tải
export function ReportTable({
  title,
  head,
  rows,
  empty = "Chưa có dữ liệu bán hàng trong kỳ này",
}: {
  title: string;
  head: string[];
  rows: { key: string; cells: ReactNode[] }[] | undefined;
  empty?: string;
}) {
  return (
    <Panel title={title}>
      {!rows?.length ? (
        <p className="p-6 text-center text-sm text-muted-foreground">{rows ? empty : "Đang tải dữ liệu..."}</p>
      ) : (
        <table className="w-full text-sm">
          <thead className="text-muted-foreground">
            <tr className="border-b">
              {head.map((h, i) => (
                <th key={h} className={cn("px-4 py-2 max-md:px-3", i === 0 ? "text-left" : "text-right")}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.key} className="border-b last:border-0">
                {row.cells.map((cell, i) => (
                  <td key={i} className={cn("px-4 py-2 max-md:px-3", i > 0 && "whitespace-nowrap text-right tabular-nums")}>
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Panel>
  );
}

export function RevenueChart({ data }: { data: { period: string; revenue: number }[] | undefined }) {
  // số liệu kéo qua nhiều năm thì trục phải ghi cả năm, kẻo nhầm thứ tự ngày
  const manyYears = !!data?.length && data[0]!.period.slice(0, 4) !== data[data.length - 1]!.period.slice(0, 4);
  const tick = (v: string) => (manyYears ? `${vnDate(v).slice(0, 5)}/${v.slice(2, 4)}` : vnDate(v).slice(0, 5));
  return (
    <Panel title="Doanh thu theo ngày">
      <div className="h-64 px-2 pb-2 pt-4">
        {!data?.length ? (
          <p className="flex h-full items-center justify-center text-sm text-muted-foreground">
            {data ? "Chưa có dữ liệu bán hàng trong kỳ này" : "Đang tải dữ liệu..."}
          </p>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data}>
              <CartesianGrid vertical={false} className="stroke-border" />
              <XAxis dataKey="period" fontSize={12} tickLine={false} minTickGap={12} tickFormatter={tick} />
              <YAxis fontSize={12} tickLine={false} axisLine={false} width={52} tickFormatter={shortMoney} />
              <Tooltip
                cursor={{ className: "fill-muted" }}
                labelFormatter={(v) => vnDate(String(v))}
                formatter={(value: number) => [formatCurrency(value), "Doanh thu"]}
              />
              <Bar dataKey="revenue" fill="hsl(var(--primary))" radius={[2, 2, 0, 0]} maxBarSize={40} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </Panel>
  );
}

// chưa tải xong thì hiện "…", không hiện số 0 (dễ tưởng là không bán được gì)
export const money = (value: number | undefined) => (value === undefined ? "…" : formatCurrency(value));
export const count = (value: number | undefined) => (value === undefined ? "…" : value.toLocaleString("vi-VN"));
