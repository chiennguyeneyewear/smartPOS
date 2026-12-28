// Trang Tổng quan. Bản trước đó vẫn mở được ở /dashboard-cu.
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowRight, ReceiptText } from "lucide-react";
import { Link } from "react-router-dom";
import { TOPBAR_SLOT_ID } from "@/components/layout/topbar";
import { DatePicker } from "@/components/shared/date-picker";
import { Card } from "@/components/ui/card";
import { useAuthStore } from "@/stores/auth-store";
import { useReportBranchId } from "@/hooks/use-report-branch-id";
import {
  useBranchComparisonReport,
  useTrendReport,
  useDashboardSummary,
  useProfitReport,
  useSalesStaffPerformanceReport,
  useTopProductsReport,
} from "@/features/reports/hooks";
import { useInvoices } from "@/features/sales/hooks";
import { usePreorders } from "@/features/preorders/hooks";
import { useStock } from "@/features/inventory/hooks";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { getComparison, monthKey, monthName, recentMonths, type DemoPreset } from "./overview-period";
import { cn, formatRelativeTime } from "@/lib/utils";
import { TrendChart } from "./overview-chart";
import { MoneyValue, formatCompact, formatFull } from "./dashboard-widgets";
import type { TrendPoint } from "@/features/reports/api";
import { RhythmCard } from "@/demo/rhythm-card";
import { ProductArt } from "@/demo/product-art";
import { FocusValue } from "@/demo/focus-value";
import { useIdea } from "@/demo/ideas";

const PERIODS: { value: DemoPreset; label: string }[] = [
  { value: "today", label: "Hôm nay" },
  { value: "last_7_days", label: "7 ngày" },
  { value: "this_month", label: "Tháng này" },
  { value: "last_month", label: "Tháng trước" },
  { value: "this_year", label: "Năm này" },
];
const MORE_PERIODS: { value: DemoPreset; label: string }[] = [
  { value: "yesterday", label: "Hôm qua" },
  { value: "custom", label: "Tùy chỉnh" },
  { value: "compare", label: "So sánh tháng" },
];

const SELLER_SINCE_ISO = new Date("2026-10-01T00:00:00+07:00").toISOString();
const DAY_MS = 86_400_000;
const CARD = "rounded-xl p-5 shadow-[0_1px_2px_rgba(16,24,40,0.05)]";
const CHIP =
  "h-8 rounded-lg border px-3 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
// Mỗi cơ sở giữ một màu cố định để nhận ra ngay ở bất cứ đâu trên trang.
const BRANCH_COLORS = ["hsl(var(--primary))", "#eb6834", "#1baf7a", "#eda100", "#4a3aa7", "#e87ba4"];
type Metric = "revenue" | "profit" | "orders" | "average";
const TITLE = "text-[15px] font-medium leading-5";
const MUTED = "text-[13px] leading-5 text-muted-foreground";

const pad = (n: number) => String(n).padStart(2, "0");
const inputDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const money = (value: number) => `${formatFull(value)} ₫`;

function formatRange(from: Date, to: Date) {
  const a = from.toLocaleDateString("vi-VN");
  const b = to.toLocaleDateString("vi-VN");
  return a === b ? a : `${a} – ${b}`;
}

// Trục thời gian liền mạch: ngày (hoặc giờ, tháng) không bán vẫn có điểm 0, để không bị hiểu nhầm.
function timeline(data: TrendPoint[], from: Date, to: Date, groupBy: "hour" | "day" | "month") {
  const found = new Map(data.map((d) => [d.period, d]));
  const empty = { revenue: 0, orders: 0, cost: 0, expenses: 0 };
  if (groupBy === "hour") {
    return Array.from({ length: 24 }, (_, h) => ({
      label: `${h}h`,
      ...(found.get(`${pad(h)}:00`) ?? empty),
    }));
  }
  const out: (typeof empty & { label: string })[] = [];
  const cursor = new Date(from.getFullYear(), from.getMonth(), groupBy === "month" ? 1 : from.getDate());
  while (cursor <= to) {
    const month = `${cursor.getFullYear()}-${pad(cursor.getMonth() + 1)}`;
    const label =
      groupBy === "month"
        ? `Th ${cursor.getMonth() + 1}/${String(cursor.getFullYear()).slice(2)}`
        : `${pad(cursor.getDate())}/${pad(cursor.getMonth() + 1)}`;
    const key = groupBy === "month" ? month : `${month}-${pad(cursor.getDate())}`;
    out.push({ ...(found.get(key) ?? empty), label });
    if (groupBy === "month") cursor.setMonth(cursor.getMonth() + 1);
    else cursor.setDate(cursor.getDate() + 1);
  }
  return out;
}

function pick(metric: Metric, b: { revenue: number; orders: number; cost: number; expenses: number }) {
  if (metric === "revenue") return b.revenue;
  if (metric === "orders") return b.orders;
  if (metric === "profit") return b.revenue - b.cost - b.expenses;
  return b.orders ? b.revenue / b.orders : null;
}

// Đặt được nút lọc lên thanh trên khi màn hình đủ rộng.
function useTopbarSlot() {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useEffect(() => {
    const wide = window.matchMedia("(min-width: 1024px)");
    const update = () => setSlot(wide.matches ? document.getElementById(TOPBAR_SLOT_ID) : null);
    update();
    wide.addEventListener("change", update);
    return () => wide.removeEventListener("change", update);
  }, []);
  return slot;
}

// Chỉ trên điện thoại: hôm nay mỗi cơ sở bán được bao nhiêu, không phải đổi kỳ.
function TodayByBranch({
  rows,
}: {
  rows: { branchId: string; branchName: string; revenue: number; invoiceCount: number }[] | undefined;
}) {
  const sorted = [...(rows ?? [])].sort((a, b) => a.branchName.localeCompare(b.branchName, "vi"));
  return (
    <Card className={cn(CARD, "p-4 md:hidden")}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className={TITLE}>Hôm nay</h2>
        <span className="text-lg font-semibold tabular-nums">
          {rows ? <MoneyValue value={sorted.reduce((s, b) => s + b.revenue, 0)} /> : "…"}
        </span>
      </div>
      <ul className="mt-2 divide-y">
        {sorted.map((b, i) => (
          <li key={b.branchId} className="flex items-center gap-2 py-2 text-sm">
            <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: BRANCH_COLORS[i % BRANCH_COLORS.length] }} />
            <span className="min-w-0 flex-1 truncate">{b.branchName}</span>
            <span className="text-muted-foreground tabular-nums">{b.invoiceCount} đơn</span>
            <span className="w-28 shrink-0 text-right font-medium tabular-nums">
              <MoneyValue value={b.revenue} />
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

// Một chỉ số trong dải trên cùng; bấm vào để biểu đồ vẽ theo nó.
function Kpi({
  label,
  value,
  current,
  previous,
  previousName,
  active,
  onSelect,
}: {
  label: string;
  value: React.ReactNode;
  current: number | undefined;
  previous: number | undefined;
  previousName: string;
  active: boolean;
  onSelect: () => void;
}) {
  const ready = current !== undefined && previous !== undefined;
  let change: { up: boolean; text: string } | null = null;
  if (ready && previous > 0) {
    const ratio = current / previous;
    const up = current >= previous;
    const percent = Math.abs((ratio - 1) * 100).toFixed(1).replace(".", ",");
    // Tăng quá lớn thì "gấp 7,9 lần" dễ hiểu hơn "+689,7%".
    change = { up, text: ratio >= 3 ? `gấp ${ratio.toFixed(1).replace(".", ",")} lần` : `${up ? "+" : "−"}${percent}%` };
  }
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onSelect}
      className="relative flex min-w-0 flex-col items-start bg-card px-4 py-3 text-left transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring xl:px-5"
    >
      <span className="block text-xs leading-4 text-muted-foreground">{label}</span>
      <span className="mt-1 block h-7 text-lg font-semibold leading-7 tabular-nums tracking-tight sm:text-2xl">
        <FocusValue value={current}>{value}</FocusValue>
      </span>
      <span className="mt-1 flex flex-wrap items-center gap-x-1.5 text-xs leading-4 text-muted-foreground">
        {!ready ? (
          "…"
        ) : change ? (
          <>
            <span className={cn("font-medium tabular-nums", change.up ? "text-success" : "text-destructive")}>
              {change.text}
            </span>
            so với {previousName.toLowerCase()}
          </>
        ) : (
          `${previousName} chưa có số`
        )}
      </span>
      {active && <span className="absolute inset-x-4 bottom-0 h-0.5 rounded-full bg-primary xl:inset-x-5" />}
    </button>
  );
}

function CardHead({ title, meta }: { title: string; meta?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <h2 className={TITLE}>{title}</h2>
      {meta && <span className="shrink-0 text-xs text-muted-foreground">{meta}</span>}
    </div>
  );
}

function StatusTile({ to, label, value, dot }: { to: string; label: string; value: string; dot: string }) {
  return (
    <Link
      to={to}
      className="rounded-lg border px-3 py-2 transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className="flex items-center gap-2 text-xs leading-4 text-muted-foreground">
        <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", dot)} />
        {label}
      </span>
      <span className="block text-lg font-semibold leading-6 tabular-nums">{value}</span>
    </Link>
  );
}

export function OverviewPage() {
  const ownBranchId = useReportBranchId();
  // Admin lọc được theo từng cơ sở; "all" là gộp cả ba.
  const [pickedBranch, setPickedBranch] = useState("all");
  const [mode, setMode] = useState<"line" | "bar">("line");
  const [showPrevious, setShowPrevious] = useState(true);
  const [showOrders, setShowOrders] = useState(true);
  const slot = useTopbarSlot();
  const rhythm = useIdea("nhip");
  const drawn = useIdea("tranh");
  // So sánh các cơ sở và việc cần xử lý chỉ dành cho admin, giống trang trước.
  const isAdmin = useAuthStore((s) => s.user?.role === "admin");
  const firstBranchId = useAuthStore((s) => s.user?.branches[0]?.id ?? "");
  const branchId = isAdmin ? (pickedBranch === "all" ? undefined : pickedBranch) : ownBranchId;
  const [preset, setPreset] = useState<DemoPreset>("this_month");
  // Mặc định so hai tháng đã trọn gần nhất.
  const [months, setMonths] = useState(() => {
    const now = new Date();
    return {
      a: monthKey(new Date(now.getFullYear(), now.getMonth() - 1, 1)),
      b: monthKey(new Date(now.getFullYear(), now.getMonth() - 2, 1)),
    };
  });
  const [metric, setMetric] = useState<Metric>("revenue");
  const [customFrom, setCustomFrom] = useState(() => inputDate(new Date()));
  const [customTo, setCustomTo] = useState(() => inputDate(new Date()));

  const comparison = getComparison(preset, { from: customFrom, to: customTo }, months);
  const { name, previousName, upToDay } = comparison;
  const range = { from: comparison.from, to: comparison.to };
  const previousStart = comparison.previousFrom;
  const previousEnd = comparison.previousTo;
  const from = range.from.toISOString();
  const to = range.to.toISOString();
  const prevFrom = previousStart.toISOString();
  const prevTo = previousEnd.toISOString();
  const days = Math.ceil((range.to.getTime() - range.from.getTime()) / DAY_MS);
  const groupBy = days <= 1 ? "hour" : days <= 31 ? "day" : "month";

  const { data: summary } = useDashboardSummary({ branchId, from, to });
  const { data: previous } = useDashboardSummary({ branchId, from: prevFrom, to: prevTo });
  const { data: profit } = useProfitReport({ branchId, from, to });
  const { data: previousProfit } = useProfitReport({ branchId, from: prevFrom, to: prevTo });
  const { data: trend } = useTrendReport({ branchId, from, to, groupBy });
  const { data: previousTrend } = useTrendReport({ branchId, from: prevFrom, to: prevTo, groupBy });
  const { data: branches } = useBranchComparisonReport({ from, to });
  const { data: previousBranches } = useBranchComparisonReport({ from: prevFrom, to: prevTo });
  const { data: products } = useTopProductsReport({ branchId, from, to, limit: 5, sortBy: "quantity" });
  const { data: sellers } = useSalesStaffPerformanceReport({
    branchId,
    from: from > SELLER_SINCE_ISO ? from : SELLER_SINCE_ISO,
    to,
  });
  const todayRange = getComparison("today", { from: customFrom, to: customTo }, months);
  const { data: todayBranches } = useBranchComparisonReport({
    from: todayRange.from.toISOString(),
    to: todayRange.to.toISOString(),
  });
  const { data: partial } = useInvoices({ paymentStatus: "PARTIAL", status: "COMPLETED" }, { enabled: isAdmin });
  const { data: pending } = useInvoices({ paymentStatus: "PENDING", status: "COMPLETED" }, { enabled: isAdmin });
  const { data: preorders } = usePreorders({ status: "DEPOSITED" });
  const { data: stock } = useStock({ branchId: branchId ?? firstBranchId });

  // Chưa tải xong thì hiện "…", không hiện số 0 (dễ tưởng là hôm nay không bán được gì).
  const show = (ready: unknown, text: string) => (ready ? text : "…");
  const revenue = summary?.revenue ?? 0;
  const count = summary?.invoiceCount ?? 0;
  const cost = profit?.cost ?? 0;
  const spent = (trend ?? []).reduce((sum, t) => sum + t.expenses, 0);
  const left = revenue - cost - spent;
  const loaded = summary && profit && trend;
  const previousLeft =
    previous && previousProfit && previousTrend
      ? previous.revenue - previousProfit.cost - previousTrend.reduce((sum, t) => sum + t.expenses, 0)
      : undefined;
  const average = count ? revenue / count : 0;
  const previousAverage = previous ? (previous.invoiceCount ? previous.revenue / previous.invoiceCount : 0) : undefined;

  const inBranch = (x: { branchId: string }) => !branchId || x.branchId === branchId;
  const balance = (inv: NonNullable<typeof partial>[number]) =>
    inv.totalAmount - inv.depositAmount - inv.payments.reduce((s, p) => s + p.amount, 0);
  const ageInDays = (inv: NonNullable<typeof partial>[number]) =>
    Math.floor((Date.now() - new Date(inv.completedAt ?? inv.createdAt).getTime()) / DAY_MS);
  const owing = (partial ?? []).filter(inBranch);
  const waiting = (pending ?? []).filter(inBranch);
  const owedTotal = owing.reduce((s, inv) => s + balance(inv), 0);
  const notDelivered = (preorders ?? []).filter(inBranch);
  // Trong số đơn của kỳ đang xem, bao nhiêu đơn đã thu đủ tiền.
  const unpaidInPeriod = [...owing, ...waiting].filter((inv) => {
    const at = inv.completedAt ?? inv.createdAt;
    return at >= from && at <= to;
  }).length;
  const paidShare = count > 0 && partial && pending ? Math.max(0, ((count - unpaidInPeriod) / count) * 100) : null;
  // Việc làm được ngay: xác nhận thanh toán trước, rồi đến nợ lâu nhất.
  const urgent = [
    ...waiting.map((inv) => ({ inv, amount: inv.totalAmount - inv.depositAmount, note: "chờ xác nhận" })),
    ...owing
      .filter((inv) => ageInDays(inv) >= 14)
      .sort((a, b) => ageInDays(b) - ageInDays(a))
      .map((inv) => ({ inv, amount: balance(inv), note: `nợ ${ageInDays(inv)} ngày` })),
  ];
  const watched = (stock ?? []).filter((s) => s.product.reorderThreshold != null);
  const low = watched.filter((s) => s.quantity < (s.product.reorderThreshold ?? 0));

  const nowPoints = trend ? timeline(trend, range.from, range.to, groupBy) : [];
  const beforePoints = previousTrend ? timeline(previousTrend, previousStart, previousEnd, groupBy) : [];
  // Hai tháng đặt chồng lên nhau theo ngày 1, 2, 3…; tháng nào dài hơn thì trục theo tháng đó.
  const byDayOfMonth = preset === "this_month" || preset === "last_month" || preset === "compare";
  const chart = Array.from({ length: Math.max(nowPoints.length, beforePoints.length) }, (_, i) => {
    const point = nowPoints[i];
    const old = beforePoints[i];
    return {
      label: byDayOfMonth ? String(i + 1) : (point?.label ?? ""),
      currentLabel: point?.label ?? "",
      current: point ? pick(metric, point) : null,
      previousLabel: old ? (groupBy === "hour" ? `${old.label} ${previousName.toLowerCase()}` : old.label) : "",
      previous: old ? pick(metric, old) : null,
      orders: point ? point.orders : null,
    };
  });
  const metricName = { revenue: "Doanh thu", profit: "Lợi nhuận", orders: "Số đơn", average: "Trung bình mỗi đơn" }[metric];
  const metricFormat = metric === "orders" ? (n: number) => `${formatFull(n)} đơn` : money;
  const branchRows = [...(branches ?? [])].sort((a, b) => a.branchName.localeCompare(b.branchName, "vi"));
  const branchTotal = branchRows.reduce((s, b) => s + b.revenue, 0);
  const soldBy = (sellers?.data ?? []).filter((s) => s.revenue > 0);
  const topSeller = soldBy[0]?.revenue ?? 0;
  const topProduct = products?.[0]?.quantity ?? 0;
  const branchName = branchRows.find((b) => b.branchId === branchId)?.branchName;
  const scopeName = isAdmin ? (branchName ?? "Tất cả cơ sở") : "Cơ sở của bạn";
  const periodText =
    preset === "compare"
      ? `${name} so với ${previousName.toLowerCase()}${upToDay ? `, tính đến ngày ${upToDay}` : ""}`
      : `${name}, ${formatRange(range.from, range.to)}`;
  const metricTotal = {
    revenue: summary ? <MoneyValue value={revenue} /> : "…",
    profit: loaded ? <MoneyValue value={left} /> : "…",
    orders: show(summary, formatFull(count)),
    average: summary ? <MoneyValue value={average} /> : "…",
  }[metric];
  // Cột số đơn chỉ có nghĩa khi biểu đồ đang vẽ tiền.
  const ordersToggle = mode === "line" && (metric === "revenue" || metric === "profit");

  const filters = (
    <>
      {isAdmin && (
        <Select value={pickedBranch} onValueChange={setPickedBranch}>
          <SelectTrigger aria-label="Cơ sở" className="h-8 w-auto min-w-[148px] gap-2 rounded-lg text-[13px] shadow-none">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tất cả cơ sở</SelectItem>
            {branchRows.map((b) => (
              <SelectItem key={b.branchId} value={b.branchId}>
                {b.branchName}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
      <div className="scrollbar-none flex flex-wrap items-center gap-1 rounded-lg bg-muted p-1 max-md:w-full max-md:flex-nowrap max-md:overflow-x-auto">
        {PERIODS.map((p) => (
          <button
            key={p.value}
            type="button"
            aria-pressed={preset === p.value}
            onClick={() => setPreset(p.value)}
            className={cn(
              "h-7 shrink-0 whitespace-nowrap rounded-md px-3 text-[13px] font-medium text-muted-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring touch:h-9",
              preset === p.value && "bg-background text-foreground shadow-sm",
            )}
          >
            {p.label}
          </button>
        ))}
        <Select value={MORE_PERIODS.some((p) => p.value === preset) ? preset : ""} onValueChange={(v) => setPreset(v as DemoPreset)}>
          <SelectTrigger
            aria-label="Kỳ khác"
            className={cn(
              "h-7 w-auto shrink-0 gap-1 rounded-md border-0 bg-transparent px-3 text-[13px] font-medium text-muted-foreground shadow-none touch:h-9",
              MORE_PERIODS.some((p) => p.value === preset) && "bg-background text-foreground shadow-sm",
            )}
          >
            <SelectValue placeholder="Khác" />
          </SelectTrigger>
          <SelectContent>
            {MORE_PERIODS.map((p) => (
              <SelectItem key={p.value} value={p.value}>
                {p.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </>
  );


  return (
    <div>
      {slot && createPortal(filters, slot)}
      <div className="mx-auto max-w-[1440px] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold leading-7 max-md:hidden">Tổng quan</h1>
            <p className="text-[13px] leading-5 text-muted-foreground">
              {scopeName} · {periodText}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 max-md:w-full">
            {!slot && filters}
            {preset === "compare" && (
              <div className="flex items-center gap-2">
                {(["a", "b"] as const).map((side) => (
                  <div key={side} className="flex items-center gap-2">
                    {side === "b" && <span className="text-sm text-muted-foreground">so với</span>}
                    <Select value={months[side]} onValueChange={(v) => setMonths((m) => ({ ...m, [side]: v }))}>
                      <SelectTrigger
                        aria-label={side === "a" ? "Tháng đang xem" : "Tháng đem ra so"}
                        className="w-[152px] rounded-lg shadow-none"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {recentMonths().map((key) => (
                          <SelectItem key={key} value={key}>
                            {monthName(key)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                ))}
              </div>
            )}
            {preset === "custom" && (
              <div className="flex items-center gap-2">
                <DatePicker value={customFrom} onChange={setCustomFrom} className="w-[132px]" />
                <span className="text-sm text-muted-foreground">-</span>
                <DatePicker value={customTo} onChange={setCustomTo} className="w-[132px]" />
              </div>
            )}
            <Link
              to="/orders"
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 max-md:hidden"
            >
              Quản lý đơn hàng
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        {/* the owner opens this on the phone to ask one thing: how is each shop doing today */}
        {isAdmin && !branchId && preset !== "today" && <TodayByBranch rows={todayBranches} />}

        <Card className="grid grid-cols-2 gap-px overflow-hidden rounded-xl bg-border shadow-[0_1px_2px_rgba(16,24,40,0.05)] lg:grid-cols-4">
          <Kpi
            label="Doanh thu"
            value={summary ? <MoneyValue value={revenue} /> : "…"}
            current={summary?.revenue}
            previous={previous?.revenue}
            previousName={previousName}
            active={metric === "revenue"}
            onSelect={() => setMetric("revenue")}
          />
          <Kpi
            label="Số đơn"
            value={show(summary, formatFull(count))}
            current={summary?.invoiceCount}
            previous={previous?.invoiceCount}
            previousName={previousName}
            active={metric === "orders"}
            onSelect={() => setMetric("orders")}
          />
          <Kpi
            label="Trung bình mỗi đơn"
            value={summary ? <MoneyValue value={average} /> : "…"}
            current={summary ? average : undefined}
            previous={previousAverage}
            previousName={previousName}
            active={metric === "average"}
            onSelect={() => setMetric("average")}
          />
          <Kpi
            label="Lợi nhuận"
            value={loaded ? <MoneyValue value={left} className={left < 0 ? "text-destructive" : undefined} /> : "…"}
            current={loaded ? left : undefined}
            previous={previousLeft}
            previousName={previousName}
            active={metric === "profit"}
            onSelect={() => setMetric("profit")}
          />
        </Card>

        <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
          <Card className={cn(CARD, "flex flex-col p-4", isAdmin ? "lg:col-span-8" : "lg:col-span-12")}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-xs leading-4 text-muted-foreground">
                  {metricName} theo {groupBy === "hour" ? "giờ" : groupBy === "day" ? "ngày" : "tháng"}
                </h2>
                <p className="mt-1 text-2xl font-semibold leading-8 tabular-nums">{metricTotal}</p>
                <p className="text-xs leading-5 text-muted-foreground">
                  {summary ? `${formatFull(count)} đơn, ${formatFull(summary.cancelledCount)} đơn hủy` : "…"}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex gap-1 rounded-lg bg-muted p-1">
                  {([["line", "Đường cong"], ["bar", "Cột so sánh"]] as const).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={mode === value}
                      onClick={() => setMode(value)}
                      className={cn(
                        "h-6 rounded-md px-2 text-xs font-medium text-muted-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        mode === value && "bg-background text-foreground shadow-sm",
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  aria-pressed={showPrevious}
                  onClick={() => setShowPrevious((v) => !v)}
                  className={cn(CHIP, showPrevious ? "bg-muted text-foreground" : "text-muted-foreground")}
                >
                  {previousName}
                </button>
                {ordersToggle && (
                  <button
                    type="button"
                    aria-pressed={showOrders}
                    onClick={() => setShowOrders((v) => !v)}
                    className={cn(CHIP, showOrders ? "bg-muted text-foreground" : "text-muted-foreground")}
                  >
                    Số đơn
                  </button>
                )}
              </div>
            </div>
            <div className="mt-3 min-h-56 flex-1">
              {trend ? (
                <TrendChart
                  data={chart}
                  format={metricFormat}
                  mode={mode}
                  showPrevious={showPrevious}
                  showOrders={ordersToggle && showOrders}
                />
              ) : (
                <p className={MUTED}>Đang tải…</p>
              )}
            </div>
          </Card>

          {isAdmin && (
            <div className="space-y-3 lg:col-span-4">
              <Card className={cn(CARD, "p-4")}>
                <CardHead title="Tình trạng đơn hàng" meta={summary ? `${formatFull(count)} đơn trong kỳ` : undefined} />
                <div className="mt-3 flex items-baseline justify-between text-xs">
                  <span className="text-muted-foreground">Đơn đã thu đủ tiền</span>
                  <span className="font-semibold tabular-nums">
                    {paidShare === null ? "—" : `${(Math.floor(paidShare * 10) / 10).toString().replace(".", ",")}%`}
                  </span>
                </div>
                <div className="mt-2 h-2 rounded-full bg-muted">
                  <div className="h-full rounded-full bg-primary" style={{ width: `${paidShare ?? 0}%` }} />
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <StatusTile to="/orders" label="Chờ xác nhận" value={show(pending, String(waiting.length))} dot="bg-amber-500" />
                  <StatusTile to="/orders" label="Còn nợ" value={show(partial, String(owing.length))} dot="bg-destructive" />
                  <StatusTile to="/preorders" label="Cọc chưa giao" value={show(preorders, String(notDelivered.length))} dot="bg-primary" />
                  <StatusTile to="/orders" label="Đơn hủy trong kỳ" value={show(summary, String(summary?.cancelledCount ?? 0))} dot="bg-muted-foreground/40" />
                </div>
              </Card>

              <Card className={cn(CARD, "p-4")}>
                <CardHead title="Cần xử lý ngay" meta={partial ? `Còn phải thu ${formatCompact(owedTotal)}` : undefined} />
                <ul className="mt-2 divide-y">
                  {urgent.slice(0, 2).map(({ inv, amount, note }) => (
                    <li key={inv.id} className="flex items-center gap-3 py-2">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm leading-5">
                          <span className="font-medium">{inv.code}</span>{" "}
                          <span className="text-muted-foreground">{inv.customer?.name ?? "Khách lẻ"}</span>
                        </p>
                        <p className="text-xs leading-4 tabular-nums text-muted-foreground">
                          {money(amount)} · {note}
                        </p>
                      </div>
                      <Link
                        to="/orders"
                        className="shrink-0 rounded-lg border px-3 py-1 text-xs font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        Xem
                      </Link>
                    </li>
                  ))}
                  {low.length > 0 && (
                    <li className="flex items-center gap-3 py-2">
                      <p className="min-w-0 flex-1 text-sm">{low.length} món sắp hết hàng</p>
                      <Link to="/inventory/products" className="shrink-0 rounded-lg border px-3 py-1 text-xs font-medium hover:bg-muted">
                        Xem
                      </Link>
                    </li>
                  )}
                  {!urgent.length && !low.length && (
                    <li className={cn("py-3", MUTED)}>{partial && pending ? "Không có việc gấp" : "Đang tải…"}</li>
                  )}
                </ul>
                {urgent.length > 2 && (
                  <Link to="/orders" className="mt-1 block text-xs font-medium text-primary hover:underline">
                    Xem thêm {urgent.length - 2} đơn
                  </Link>
                )}
              </Card>
            </div>
          )}
        </div>

        {isAdmin && (
            <Card className={CARD}>
              <CardHead title="Ba cơ sở" meta={`So với ${previousName.toLowerCase()}`} />
              <table className="mt-4 w-full text-sm tabular-nums">
                <thead>
                  <tr className="border-b text-left text-xs text-muted-foreground">
                    <th className="pb-2 font-normal">Cơ sở</th>
                    <th className="pb-2 text-right font-normal">Doanh thu</th>
                    <th className="pb-2 text-right font-normal">Tăng giảm</th>
                    <th className="pb-2 text-right font-normal">Số đơn</th>
                    <th className="hidden pb-2 text-right font-normal xl:table-cell">TB mỗi đơn</th>
                    <th className="hidden w-[26%] pb-2 pl-6 font-normal md:table-cell">Tỷ trọng</th>
                  </tr>
                </thead>
                <tbody>
                  {!branches && (
                    <tr>
                      <td colSpan={6} className={cn("py-3", MUTED)}>
                        Đang tải…
                      </td>
                    </tr>
                  )}
                  {branchRows.map((b, i) => {
                    const share = branchTotal > 0 ? (b.revenue / branchTotal) * 100 : 0;
                    const change = b.revenue - (previousBranches?.find((p) => p.branchId === b.branchId)?.revenue ?? 0);
                    const color = BRANCH_COLORS[i % BRANCH_COLORS.length];
                    return (
                      <tr key={b.branchId} className="border-b transition-colors last:border-0 hover:bg-muted/40">
                        <td className="py-3">
                          <span className="flex items-center gap-2">
                            <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: color }} />
                            {b.branchName}
                          </span>
                        </td>
                        <td className="py-3 text-right font-medium">{formatCompact(b.revenue)}</td>
                        <td
                          className={cn(
                            "py-3 text-right",
                            change > 0 ? "text-success" : change < 0 ? "text-destructive" : "text-muted-foreground",
                          )}
                        >
                          {!previousBranches || change === 0 ? "—" : `${change > 0 ? "+" : "−"}${formatCompact(Math.abs(change))}`}
                        </td>
                        <td className="py-3 text-right">{b.invoiceCount}</td>
                        <td className="hidden py-3 text-right xl:table-cell">
                          {formatCompact(b.invoiceCount ? b.revenue / b.invoiceCount : 0)}
                        </td>
                        <td className="hidden py-3 pl-6 md:table-cell">
                          <div className="flex items-center gap-3">
                            <div className="h-1.5 flex-1 rounded-full bg-muted">
                              <div className="h-full rounded-full" style={{ width: `${share}%`, backgroundColor: color }} />
                            </div>
                            <span className="w-10 text-right">{Math.round(share)}%</span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </Card>
        )}

        {isAdmin && rhythm && <RhythmCard branchId={branchId} />}

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <Card className={CARD}>
            <CardHead title="Bán chạy nhất" meta="Số lượng bán" />
            <ol className="mt-2 divide-y">
              {(products ?? []).map((p, i) => (
                <li key={p.productId} className="flex items-center gap-3 py-3 text-sm">
                  <span className="w-4 shrink-0 tabular-nums text-muted-foreground">{i + 1}</span>
                  {drawn && <ProductArt name={p.name} className="-my-1 h-9 w-11 shrink-0 rounded-md p-0.5" />}
                  <span className="min-w-0 flex-1 leading-5">{p.name}</span>
                  <span
                    className={cn("shrink-0 font-medium tabular-nums", p.quantity === topProduct && "text-primary")}
                  >
                    {p.quantity}
                  </span>
                </li>
              ))}
              {!products?.length && <li className={cn("py-3", MUTED)}>{products ? "Chưa có dữ liệu" : "Đang tải…"}</li>}
            </ol>
          </Card>

          <Card className={CARD}>
            <CardHead title="Nhân viên bán tốt" meta="Từ 01/10/2026" />
            <ul className="mt-4 space-y-4">
              {soldBy.map((s) => (
                <li key={s.sellerId} className="flex items-center gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium">
                    {s.name.trim().split(/\s+/).pop()?.charAt(0).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="truncate">{s.name}</span>
                      <span className="shrink-0 font-medium tabular-nums">{formatCompact(s.revenue)}</span>
                    </div>
                    <div className="mt-2 h-1 rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: `${topSeller > 0 ? (s.revenue / topSeller) * 100 : 0}%` }}
                      />
                    </div>
                  </div>
                </li>
              ))}
              {!soldBy.length && (
                <li className={MUTED}>{sellers ? "Chưa có ai được ghi là người bán trong kỳ này" : "Đang tải…"}</li>
              )}
            </ul>
            {!!sellers?.unassignedRevenue && (
              <p className="mt-4 border-t pt-3 text-xs leading-5 text-muted-foreground">
                {formatCompact(sellers.unassignedRevenue)} hàng bán chưa ghi người bán, nên bảng này chưa đầy đủ
              </p>
            )}
          </Card>

          <Card className="flex flex-col overflow-hidden rounded-xl shadow-[0_1px_2px_rgba(16,24,40,0.05)]">
            <div className="px-5 pb-2 pt-5">
              <CardHead title="Hoạt động gần đây" />
            </div>
            <div className="relative h-80 lg:h-auto lg:min-h-80 lg:flex-1">
              <div className="scrollbar-thin absolute inset-0 overflow-y-auto px-5 pb-2" tabIndex={0}>
                <ul className="divide-y">
                  {(summary?.recentActivities ?? []).map((activity) => {
                    const isCancelled = activity.type === "CANCELLED";
                    return (
                      <li key={`${activity.type}-${activity.id}`} className="flex gap-3 py-3">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                          <ReceiptText className="h-4 w-4" strokeWidth={1.5} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm leading-5">
                            <span className="font-medium text-primary">{activity.userName}</span>{" "}
                            <span className={isCancelled ? "text-destructive" : "text-[hsl(142_72%_27%)]"}>
                              {isCancelled ? "vừa hủy đơn hàng" : "vừa bán đơn hàng"}
                            </span>{" "}
                            với giá trị{" "}
                            <span className="whitespace-nowrap font-medium tabular-nums">
                              {money(activity.totalAmount)}
                            </span>
                          </p>
                          <p className="text-xs leading-5 text-muted-foreground">
                            {activity.at ? formatRelativeTime(activity.at) : ""}
                          </p>
                        </div>
                      </li>
                    );
                  })}
                  {!summary?.recentActivities.length && (
                    <li className={cn("py-3", MUTED)}>{summary ? "Chưa có hoạt động" : "Đang tải…"}</li>
                  )}
                </ul>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
