// Biểu đồ chính của trang Tổng quan: kỳ này so với kỳ trước, dạng đường cong hoặc cột,
// có thể kèm cột mờ số đơn (chỉ để thấy nhịp bán; con số xem khi rê chuột).
import { Area, Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatCompact } from "./dashboard-widgets";

const PRIMARY = "hsl(var(--primary))";
const BEFORE = "hsl(var(--muted-foreground) / 0.5)";
const TICK = { fontSize: 12, fill: "hsl(var(--muted-foreground))" };

export interface TrendRow {
  label: string;
  currentLabel: string;
  current: number | null;
  previousLabel: string;
  previous: number | null;
  orders: number | null;
}

function TrendTooltip({
  active,
  payload,
  format,
  showPrevious,
  showOrders,
}: {
  active?: boolean;
  payload?: { payload: TrendRow }[];
  format: (n: number) => string;
  showPrevious: boolean;
  showOrders: boolean;
}) {
  const row = payload?.[0]?.payload;
  if (!active || !row) return null;
  const lines = [{ key: "now", label: row.currentLabel, value: row.current, color: PRIMARY }];
  if (showPrevious) lines.push({ key: "before", label: row.previousLabel, value: row.previous, color: BEFORE });
  return (
    <div className="min-w-44 rounded-lg border bg-card px-3 py-2 text-xs shadow-md">
      {lines.map((line) => (
        <div key={line.key} className="flex items-center justify-between gap-4 py-0.5 tabular-nums">
          <span className="flex items-center gap-2 text-muted-foreground">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: line.color }} />
            {line.label || "Không có"}
          </span>
          <span className="font-medium">{line.value === null ? "—" : format(line.value)}</span>
        </div>
      ))}
      {showOrders && row.orders !== null && (
        <div className="mt-1 flex justify-between gap-4 border-t pt-1 tabular-nums text-muted-foreground">
          <span>Số đơn</span>
          <span>{row.orders}</span>
        </div>
      )}
    </div>
  );
}

export function TrendChart({
  data,
  format,
  mode,
  showPrevious,
  showOrders,
}: {
  data: TrendRow[];
  format: (n: number) => string;
  mode: "line" | "bar";
  showPrevious: boolean;
  showOrders: boolean;
}) {
  const few = data.length <= 12;
  const mostOrders = Math.max(1, ...data.map((d) => d.orders ?? 0));
  return (
    <ResponsiveContainer width="100%" height="100%">
      <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} barGap={2}>
        <defs>
          <linearGradient id="trendFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={PRIMARY} stopOpacity={0.18} />
            <stop offset="100%" stopColor={PRIMARY} stopOpacity={0.01} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke="hsl(var(--border))" strokeOpacity={0.7} strokeDasharray="3 3" />
        <XAxis
          dataKey="label"
          // Trục chỉ ghi "Th 10" cho đỡ chật; năm vẫn hiện khi rê chuột.
          tickFormatter={(v: string) => v.replace(/^(Th \d+)\/\d+$/, "$1")}
          tick={TICK}
          tickLine={false}
          axisLine={false}
          tickMargin={12}
          interval="preserveStartEnd"
          minTickGap={4}
          padding={{ left: 12, right: 12 }}
        />
        <YAxis tick={TICK} tickLine={false} axisLine={false} width={56} tickFormatter={formatCompact} tickCount={5} />
        {/* Trục ẩn cho số đơn, để cột chỉ cao tối đa nửa khung và không che đường doanh thu. */}
        <YAxis yAxisId="orders" hide domain={[0, mostOrders * 2]} />
        <Tooltip
          content={<TrendTooltip format={format} showPrevious={showPrevious} showOrders={showOrders} />}
          cursor={
            mode === "bar"
              ? { fill: "hsl(var(--muted))" }
              : { stroke: "hsl(var(--muted-foreground) / 0.35)", strokeWidth: 1 }
          }
        />
        {mode === "line" && showOrders && (
          <Bar yAxisId="orders" dataKey="orders" fill="hsl(var(--muted-foreground) / 0.16)" radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
        )}
        {mode === "bar" && showPrevious && (
          <Bar dataKey="previous" fill="hsl(var(--muted-foreground) / 0.28)" radius={[4, 4, 0, 0]} maxBarSize={20} isAnimationActive={false} />
        )}
        {mode === "bar" && (
          <Bar dataKey="current" fill={PRIMARY} radius={[4, 4, 0, 0]} maxBarSize={20} isAnimationActive={false} />
        )}
        {mode === "line" && showPrevious && (
          <Line
            type="monotone"
            dataKey="previous"
            stroke={BEFORE}
            strokeWidth={1.5}
            dot={false}
            activeDot={{ r: 3, fill: BEFORE, stroke: "none" }}
            connectNulls
            isAnimationActive={false}
          />
        )}
        {mode === "line" && (
          <Area
            type="monotone"
            dataKey="current"
            stroke={PRIMARY}
            strokeWidth={2.5}
            fill="url(#trendFill)"
            dot={few ? { r: 3, fill: "hsl(var(--card))", stroke: PRIMARY, strokeWidth: 2 } : false}
            activeDot={{ r: 5, fill: PRIMARY, stroke: "hsl(var(--card))", strokeWidth: 2 }}
            connectNulls
            isAnimationActive={false}
          />
        )}
      </ComposedChart>
    </ResponsiveContainer>
  );
}
