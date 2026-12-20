// Biểu đồ chính của trang Tổng quan: kỳ này (đường liền, tô nhạt) so với kỳ trước (đường đứt).
import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatCompact } from "./dashboard-widgets";

const PRIMARY = "hsl(var(--primary))";
const BEFORE = "hsl(var(--muted-foreground) / 0.55)";
const TICK = { fontSize: 12, fill: "hsl(var(--muted-foreground))" };

export interface TrendRow {
  label: string;
  currentLabel: string;
  current: number | null;
  previousLabel: string;
  previous: number | null;
}

function TrendTooltip({
  active,
  payload,
  format,
}: {
  active?: boolean;
  payload?: { payload: TrendRow }[];
  format: (n: number) => string;
}) {
  const row = payload?.[0]?.payload;
  if (!active || !row) return null;
  return (
    <div className="min-w-44 rounded-lg border bg-card px-3 py-2 text-xs shadow-md">
      {[
        { label: row.currentLabel, value: row.current, color: PRIMARY },
        { label: row.previousLabel, value: row.previous, color: BEFORE },
      ].map((line) => (
        <div key={line.color} className="flex items-center justify-between gap-4 py-0.5 tabular-nums">
          <span className="flex items-center gap-2 text-muted-foreground">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: line.color }} />
            {line.label || "Không có"}
          </span>
          <span className="font-medium">{line.value === null ? "—" : format(line.value)}</span>
        </div>
      ))}
    </div>
  );
}

export function TrendChart({ data, format }: { data: TrendRow[]; format: (n: number) => string }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
        <defs>
          <linearGradient id="trendFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={PRIMARY} stopOpacity={0.16} />
            <stop offset="100%" stopColor={PRIMARY} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke="hsl(var(--border))" strokeOpacity={0.7} />
        <XAxis dataKey="label" tick={TICK} tickLine={false} axisLine={false} tickMargin={12} interval="preserveStartEnd" minTickGap={4} padding={{ left: 12, right: 12 }} />
        <YAxis tick={TICK} tickLine={false} axisLine={false} width={56} tickFormatter={formatCompact} tickCount={5} />
        <Tooltip
          content={<TrendTooltip format={format} />}
          cursor={{ stroke: "hsl(var(--muted-foreground) / 0.35)", strokeWidth: 1 }}
        />
        <Line
          type={data.length <= 12 ? "monotone" : "linear"}
          dataKey="previous"
          stroke={BEFORE}
          strokeWidth={1.5}
          strokeDasharray="4 4"
          dot={false}
          activeDot={{ r: 3, fill: BEFORE, stroke: "none" }}
          connectNulls
          isAnimationActive={false}
        />
        <Area
          type={data.length <= 12 ? "monotone" : "linear"}
          dataKey="current"
          stroke={PRIMARY}
          strokeWidth={2}
          fill="url(#trendFill)"
          dot={data.length <= 12 ? { r: 3, fill: "hsl(var(--card))", stroke: PRIMARY, strokeWidth: 2 } : false}
          activeDot={{ r: 5, fill: PRIMARY, stroke: "hsl(var(--card))", strokeWidth: 2 }}
          connectNulls
          isAnimationActive={false}
        />
      </ComposedChart>
    </ResponsiveContainer>
  );
}
