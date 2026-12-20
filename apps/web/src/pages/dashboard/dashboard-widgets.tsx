import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { cn } from "@/lib/utils";

const PRIMARY = "hsl(var(--primary))";
const GRID_COLOR = "hsl(var(--border))";

const numberFormat = new Intl.NumberFormat("vi-VN");
const oneDecimal = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });

// 52.500.000 -> "52,5 tr", 1.250.000.000 -> "1,3 tỷ": short enough for axis ticks and bar labels.
export function formatCompact(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1e9) return `${oneDecimal.format(value / 1e9)} tỷ`;
  if (abs >= 1e6) return `${oneDecimal.format(value / 1e6)} tr`;
  if (abs >= 1e3) return `${oneDecimal.format(value / 1e3)}k`;
  return String(Math.round(value));
}

// Number with a quiet "₫" suffix, so the eye lands on the digits instead of the currency sign.
export function MoneyValue({ value, className }: { value: number; className?: string }) {
  return (
    <span className={cn("tabular-nums", className)}>
      {numberFormat.format(Math.round(value))}
      <span className="ml-1 text-[0.6em] font-normal text-muted-foreground">₫</span>
    </span>
  );
}

export function formatFull(value: number): string {
  return numberFormat.format(Math.round(value));
}

// Small dark pill shown on hover, shared by every chart.
export function TooltipPill({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "whitespace-nowrap rounded-md bg-foreground px-2 py-1 text-xs font-medium tabular-nums text-background",
        className,
      )}
    >
      {children}
    </div>
  );
}

function ChartTooltip({ active, payload }: { active?: boolean; payload?: { value?: number }[] }) {
  if (!active || !payload?.length) return null;
  return <TooltipPill>Doanh thu: {formatFull(payload[0]!.value ?? 0)} ₫</TooltipPill>;
}

function formatPeriodTick(period: string, sameMonth: boolean): string {
  const day = period.match(/^\d{4}-(\d{2})-(\d{2})$/);
  if (day) return sameMonth ? day[2]! : `${day[2]}/${day[1]}`;
  const month = period.match(/^(\d{4})-(\d{2})$/);
  if (month) return `${month[2]}/${month[1]}`;
  const hour = period.match(/^(\d{2}):00$/);
  if (hour) return `${Number(hour[1])}h`;
  return period;
}

// At most five round steps from 0 (0, 5, 10, 15, 20 tr), topping out at or just above the tallest bar.
function buildTicks(max: number) {
  if (max <= 0) return { ticks: [0, 1], top: 1 };
  const unit = 10 ** Math.floor(Math.log10(max / 4));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * unit).find((s) => s * 4 >= max)!;
  const count = Math.ceil(max / step);
  return { ticks: Array.from({ length: count + 1 }, (_, i) => i * step), top: step * count };
}

const TICK = { fontSize: 12, fill: "hsl(var(--muted-foreground))" };

// Vertical columns over time on a quiet horizontal grid.
export function ColumnBars({
  data,
  showValues,
}: {
  data: { period: string; revenue: number }[];
  showValues?: boolean;
}) {
  const { ticks, top } = buildTicks(Math.max(0, ...data.map((d) => d.revenue)));
  const sameMonth =
    data.length > 0 && data[0]!.period.slice(0, 7) === data[data.length - 1]!.period.slice(0, 7);
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ top: showValues ? 20 : 8, right: 0, bottom: 0, left: 0 }} barCategoryGap="30%">
        {!showValues && <CartesianGrid vertical={false} stroke={GRID_COLOR} strokeOpacity={0.6} />}
        <XAxis
          dataKey="period"
          tick={TICK}
          tickLine={false}
          axisLine={{ stroke: GRID_COLOR }}
          tickMargin={8}
          interval="preserveStartEnd"
          minTickGap={12}
          tickFormatter={(v: string) => formatPeriodTick(v, sameMonth)}
        />
        <YAxis
          hide={showValues}
          tick={TICK}
          tickLine={false}
          axisLine={false}
          width={48}
          interval={0}
          domain={[0, top]}
          ticks={ticks}
          tickFormatter={formatCompact}
        />
        <Tooltip cursor={{ fill: "hsl(var(--muted))" }} content={<ChartTooltip />} />
        <Bar dataKey="revenue" maxBarSize={32} radius={[2, 2, 0, 0]} fill={PRIMARY}>
          {showValues && (
            <LabelList
              dataKey="revenue"
              position="top"
              fill={TICK.fill}
              fontSize={11}
              formatter={(v: number) => (v > 0 ? formatCompact(v).replace(" ", "\u00a0") : "")}
            />
          )}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

// Ranked list: name and value on one line, a thin bar underneath. Only the leader takes the accent.
export function RankedBars({
  items,
  formatLabel,
  formatTooltip,
}: {
  items: { key: string; name: string; value: number }[];
  formatLabel: (value: number) => string;
  formatTooltip: (value: number) => string;
}) {
  const max = Math.max(...items.map((i) => i.value), 1);
  return (
    <ol>
      {items.map((item, index) => (
        <li key={item.key} className="group relative py-2">
          <div className="flex items-baseline justify-between gap-3 text-sm leading-5">
            <span className="truncate">{item.name}</span>
            <span className="shrink-0 font-medium tabular-nums">{formatLabel(item.value)}</span>
          </div>
          <div className="mt-1.5 h-1.5 rounded-full bg-muted">
            <div
              className={cn(
                "h-full rounded-full transition-colors",
                index === 0 ? "bg-primary" : "bg-muted-foreground/40 group-hover:bg-muted-foreground/70",
              )}
              style={{ width: `${(item.value / max) * 100}%`, minWidth: item.value > 0 ? 2 : 0 }}
            />
          </div>
          <div className="pointer-events-none absolute left-1/2 top-1 z-10 hidden -translate-x-1/2 group-hover:block">
            <TooltipPill>
              {formatTooltip(item.value)} - {item.name}
            </TooltipPill>
          </div>
        </li>
      ))}
    </ol>
  );
}
