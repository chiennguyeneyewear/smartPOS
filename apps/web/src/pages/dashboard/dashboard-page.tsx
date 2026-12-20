import { useEffect, useMemo, useState } from "react";
import { ArrowDownRight, ArrowRight, ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DatePicker } from "@/components/shared/date-picker";
import { formatCurrency, formatRelativeTime } from "@/lib/utils";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth-store";
import {
  ColumnBars,
  MoneyValue,
  RankedBars,
  formatCompact,
  formatFull,
} from "./dashboard-widgets";
import { useReportBranchId } from "@/hooks/use-report-branch-id";
import { useUsers } from "@/features/users/hooks";
import {
  useBranchComparisonReport,
  useDashboardSummary,
  useProfitReport,
  useRevenueReport,
  useSalesStaffPerformanceReport,
  useTopCustomersReport,
  useTopProductsReport,
} from "@/features/reports/hooks";
import { useInvoices } from "@/features/sales/hooks";
import { PERIOD_PRESET_OPTIONS, formatPeriodLabel, getPeriodRange, type PeriodPreset } from "@/lib/period-presets";

const CARD_CLASS = "rounded-xl shadow-none";
const CARD_HEADER_CLASS = "flex-row flex-wrap items-center justify-between gap-3 space-y-0 p-5 pb-4";
const CARD_TITLE_CLASS = "text-[15px] font-medium leading-5";
const LABEL_CLASS = "text-[13px] leading-5 text-muted-foreground";
const FIGURE_CLASS = "text-2xl font-medium leading-8 tabular-nums 2xl:text-[28px]";
const EMPTY_CLASS = "flex h-32 items-center justify-center text-sm text-muted-foreground";
// Bảng nhân viên bán hàng chỉ tính từ ngày bắt đầu ghi "Người bán" này.
const SELLER_SINCE = "2026-10-01";
const SELLER_SINCE_ISO = new Date(`${SELLER_SINCE}T00:00:00+07:00`).toISOString();
// Một màu cố định cho mỗi chi nhánh (đã kiểm tra phân biệt được với người mù màu); tên và số luôn đi kèm.
const BRANCH_COLORS = ["hsl(var(--primary))", "#eb6834", "#1baf7a", "#eda100", "#4a3aa7", "#e87ba4"];

type ChartMode = "day" | "hour" | "weekday";

const CHART_TABS: { value: ChartMode; label: string }[] = [
  { value: "day", label: "Theo ngày" },
  { value: "hour", label: "Theo giờ" },
  { value: "weekday", label: "Theo thứ" },
];

function toDateInputValue(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function Stat({ label, sub, children }: { label: string; sub?: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <p className={LABEL_CLASS}>{label}</p>
      <div className={cn("mt-2", FIGURE_CLASS)}>{children}</div>
      {sub && <p className="mt-1 text-xs leading-4 text-muted-foreground">{sub}</p>}
    </div>
  );
}

// Dấu phép tính giữa các số: Doanh thu − Giá vốn = Lợi nhuận.
function Operator({ children }: { children: string }) {
  return <span className="hidden pt-7 text-xl leading-8 text-muted-foreground sm:block">{children}</span>;
}

// Each widget can override the page-wide period without touching the others;
// changing the page-wide selector resets every widget back to following it.
// A card with `since` instead starts on (and resets to) "from that day until today".
function useCardPeriod(globalPreset: PeriodPreset, customFrom: string, customTo: string, since?: string) {
  const pinned = () => (since ? { from: since, to: toDateInputValue(new Date()) } : null);
  const [override, setOverride] = useState<PeriodPreset | null>(since ? "custom" : null);
  // Dates picked for this card alone; null = use the page-wide custom dates.
  const [own, setOwn] = useState<{ from: string; to: string } | null>(pinned);
  useEffect(() => {
    setOverride(since ? "custom" : null);
    setOwn(pinned());
  }, [globalPreset, customFrom, customTo]);
  const preset = override ?? globalPreset;
  const from = own?.from ?? customFrom;
  const to = own?.to ?? customTo;
  const range = useMemo(() => getPeriodRange(preset, { from, to }), [preset, from, to]);
  return {
    preset,
    setPreset: setOverride,
    customFrom: from,
    customTo: to,
    setCustom: (f: string, t: string) => {
      setOwn({ from: f, to: t });
      setOverride("custom");
    },
    fromIso: range.from.toISOString(),
    toIso: range.to.toISOString(),
    label: formatPeriodLabel(preset, range),
  };
}

function PeriodSelect({
  period,
}: {
  period: {
    preset: PeriodPreset;
    setPreset: (p: PeriodPreset) => void;
    label: string;
    customFrom: string;
    customTo: string;
    setCustom: (from: string, to: string) => void;
  };
}) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [draftFrom, setDraftFrom] = useState(period.customFrom);
  const [draftTo, setDraftTo] = useState(period.customTo);
  const options = PERIOD_PRESET_OPTIONS;

  function choose(value: PeriodPreset) {
    if (value === "custom") {
      setDraftFrom(period.customFrom);
      setDraftTo(period.customTo);
      setPickerOpen(true);
    } else {
      period.setPreset(value);
    }
  }

  return (
    <>
    <Dialog open={pickerOpen} onOpenChange={setPickerOpen}>
      <DialogContent className="max-w-sm overflow-visible">
        <DialogHeader>
          <DialogTitle>Chọn khoảng thời gian</DialogTitle>
        </DialogHeader>
        <div className="flex items-center gap-2">
          <DatePicker value={draftFrom} onChange={setDraftFrom} className="flex-1" />
          <span className="text-sm text-muted-foreground">-</span>
          <DatePicker value={draftTo} onChange={setDraftTo} className="flex-1" />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setPickerOpen(false)}>
            Bỏ qua
          </Button>
          <Button
            disabled={draftFrom > draftTo}
            onClick={() => {
              period.setCustom(draftFrom, draftTo);
              setPickerOpen(false);
            }}
          >
            Áp dụng
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    <Select value={period.preset} onValueChange={(v) => choose(v as PeriodPreset)}>
      <SelectTrigger className="h-8 w-auto shrink-0 gap-2 whitespace-nowrap rounded-lg text-[13px] text-muted-foreground shadow-none">
        <SelectValue>{period.label}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
    </>
  );
}

export function DashboardPage() {
  const reportBranchId = useReportBranchId();
  const isAdmin = useAuthStore((s) => s.user?.role === "admin");
  // Admin có thể xem báo cáo riêng từng người dùng (CS1, CS2, CS3...); "all" = gộp tất cả.
  const [userId, setUserId] = useState<string>("all");
  const { data: users } = useUsers({ enabled: isAdmin });
  const createdById = isAdmin && userId !== "all" ? userId : undefined;
  const selectedUserName = users?.find((u) => u.id === userId)?.username;
  const [chartMode, setChartMode] = useState<ChartMode>("day");
  const [preset, setPreset] = useState<PeriodPreset>("today");
  const [customFrom, setCustomFrom] = useState(() => toDateInputValue(new Date()));
  const [customTo, setCustomTo] = useState(() => toDateInputValue(new Date()));

  const range = useMemo(
    () => getPeriodRange(preset, { from: customFrom, to: customTo }),
    [preset, customFrom, customTo],
  );
  const fromIso = range.from.toISOString();
  const toIso = range.to.toISOString();
  const periodLabel = formatPeriodLabel(preset, range);

  const { data: summary } = useDashboardSummary({ branchId: reportBranchId, from: fromIso, to: toIso, createdById });
  const { data: revenue } = useRevenueReport({
    branchId: reportBranchId,
    createdById,
    groupBy: chartMode,
    from: fromIso,
    to: toIso,
  });

  const chartData = useMemo(() => revenue ?? [], [revenue]);

  const branchPeriod = useCardPeriod(preset, customFrom, customTo);
  const sellerPeriod = useCardPeriod(preset, customFrom, customTo, SELLER_SINCE);
  const productsPeriod = useCardPeriod(preset, customFrom, customTo);
  const [productMetric, setProductMetric] = useState<"revenue" | "quantity">("revenue");
  const customersPeriod = useCardPeriod(preset, customFrom, customTo);

  const { data: topProducts } = useTopProductsReport({
    branchId: reportBranchId,
    createdById,
    from: productsPeriod.fromIso,
    to: productsPeriod.toIso,
    limit: 10,
    sortBy: productMetric,
  });
  const { data: topCustomers } = useTopCustomersReport({
    branchId: reportBranchId,
    createdById,
    from: customersPeriod.fromIso,
    to: customersPeriod.toIso,
    limit: 10,
  });

  // Invoices issued but not paid in full yet (deposit taken, balance due when the goods are picked up).
  const { data: partlyPaid } = useInvoices({ paymentStatus: "PARTIAL", status: "COMPLETED", createdById }, { enabled: isAdmin });
  const owedList = (partlyPaid ?? []).map((inv) => ({
    inv,
    owed: inv.totalAmount - inv.depositAmount - inv.payments.reduce((s, p) => s + p.amount, 0),
    days: Math.floor((Date.now() - new Date(inv.completedAt ?? inv.createdAt).getTime()) / 86_400_000),
  }));
  const owedTotal = owedList.reduce((sum, x) => sum + x.owed, 0);
  const owedOld = owedList.filter((x) => x.days >= 14).length;
  const owedMid = owedList.filter((x) => x.days >= 7 && x.days < 14).length;
  const { data: profit } = useProfitReport({ branchId: reportBranchId, createdById, from: fromIso, to: toIso });
  const { data: branchComparison } = useBranchComparisonReport({
    from: branchPeriod.fromIso,
    to: branchPeriod.toIso,
    createdById,
  });
  const { data: sellerPerformance } = useSalesStaffPerformanceReport({
    branchId: reportBranchId,
    createdById,
    // Không bao giờ tính trước ngày bắt đầu, kể cả khi chọn "Năm này".
    from: sellerPeriod.fromIso > SELLER_SINCE_ISO ? sellerPeriod.fromIso : SELLER_SINCE_ISO,
    to: sellerPeriod.toIso,
  });

  const branchTotal = useMemo(
    () => (branchComparison ?? []).reduce((sum, b) => sum + b.revenue, 0),
    [branchComparison],
  );

  const topProductsData = useMemo(
    () =>
      (topProducts ?? []).map((p) => ({
        key: p.productId,
        name: p.name,
        value: productMetric === "quantity" ? p.quantity : p.revenue,
      })),
    [topProducts, productMetric],
  );
  const topCustomersData = useMemo(
    () => (topCustomers ?? []).map((c) => ({ key: c.customerId, name: c.name, value: c.revenue })),
    [topCustomers],
  );
  const sellerData = useMemo(
    () => (sellerPerformance?.data ?? []).map((s) => ({ key: s.sellerId, name: s.name, value: s.revenue })),
    [sellerPerformance],
  );
  // Every tile in the row follows the page-wide period: revenue/cancellations/growth come from the
  // dashboard summary, cost from the profit report, and profit is derived so it always equals
  // the revenue shown next to it (invoice-level discounts included).
  const rowRevenue = summary?.revenue ?? 0;
  const rowCost = profit?.cost ?? 0;
  const rowProfit = rowRevenue - rowCost;
  const profitMargin = rowRevenue > 0 ? (rowProfit / rowRevenue) * 100 : 0;
  const growthPct = summary?.changeVsPreviousPct ?? 0;

  return (
    <div className="-m-4 min-h-[calc(100%+2rem)] bg-muted/50 p-4 md:p-6">
      <div className="mx-auto max-w-[1440px] space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3 pb-2">
          <div>
            <h1 className="text-2xl font-medium leading-8">Tổng quan</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {`Kết quả bán hàng: ${periodLabel}${selectedUserName ? ` · ${selectedUserName}` : ""}`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {isAdmin && (
              <Select value={userId} onValueChange={setUserId}>
                <SelectTrigger className="w-[176px] rounded-lg shadow-none">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tất cả người dùng</SelectItem>
                  {users?.map((u) => (
                    <SelectItem key={u.id} value={u.id}>
                      {u.username}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            <Select value={preset} onValueChange={(v) => setPreset(v as PeriodPreset)}>
              <SelectTrigger className="w-[160px] rounded-lg shadow-none">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PERIOD_PRESET_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {preset === "custom" && (
              <div className="flex items-center gap-2">
                <DatePicker value={customFrom} onChange={setCustomFrom} className="w-[132px]" />
                <span className="text-sm text-muted-foreground">-</span>
                <DatePicker value={customTo} onChange={setCustomTo} className="w-[132px]" />
              </div>
            )}
          </div>
        </div>

        <Card className={cn(CARD_CLASS, "flex flex-col xl:flex-row")}>
          <div className="grid grid-cols-1 content-start gap-4 p-5 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_auto_minmax(0,1fr)] sm:gap-3 xl:flex-[3]">
            <Stat label="Doanh thu" sub={`${summary?.invoiceCount ?? 0} hóa đơn`}>
              <MoneyValue value={rowRevenue} />
            </Stat>
            <Operator>−</Operator>
            <Stat label="Giá vốn">
              <MoneyValue value={rowCost} />
            </Stat>
            <Operator>=</Operator>
            <Stat label="Lợi nhuận" sub={`Biên lợi nhuận ${profitMargin.toFixed(1).replace(".", ",")}%`}>
              <MoneyValue value={rowProfit} className={rowProfit < 0 ? "text-destructive" : undefined} />
            </Stat>
          </div>
          <div className="grid grid-cols-2 content-start gap-4 border-t p-5 xl:flex-[2] xl:border-l xl:border-t-0">
            <Stat label="Đơn hủy" sub="đơn trong kỳ">
              {summary?.cancelledCount ?? 0}
            </Stat>
            <Stat label="Tăng trưởng doanh thu" sub="So với kỳ trước">
              <span className={cn("inline-flex items-center gap-1", growthPct >= 0 ? "text-success" : "text-destructive")}>
                {growthPct >= 0 ? <ArrowUpRight className="h-5 w-5" /> : <ArrowDownRight className="h-5 w-5" />}
                {Math.abs(growthPct).toFixed(2).replace(".", ",")}%
              </span>
            </Stat>
          </div>
        </Card>

        {isAdmin && owedList.length > 0 && (
          <Link
            to="/orders"
            className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Card
              className={cn(
                CARD_CLASS,
                "flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4 transition-colors hover:bg-accent/40",
              )}
            >
              <p className={LABEL_CLASS}>Còn phải thu</p>
              <p className="tabular-nums">
                <span className="text-lg font-medium">{formatFull(owedTotal)} ₫</span>
                <span className="text-sm text-muted-foreground"> · {owedList.length} hóa đơn chưa thu đủ</span>
              </p>
              <div className="ml-auto flex flex-wrap items-center gap-4 text-[13px]">
                {owedMid > 0 && (
                  <span className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-amber-500" />
                    {owedMid} hóa đơn quá 7 ngày
                  </span>
                )}
                {owedOld > 0 && (
                  <span className="flex items-center gap-2 text-destructive">
                    <span className="h-2 w-2 rounded-full bg-destructive" />
                    {owedOld} hóa đơn quá 14 ngày
                  </span>
                )}
                <ArrowRight className="h-4 w-4 text-muted-foreground" strokeWidth={1.5} />
              </div>
            </Card>
          </Link>
        )}

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <Card className={cn(CARD_CLASS, "lg:col-span-2")}>
            <div className="flex flex-wrap items-start justify-between gap-4 p-5">
              <div>
                <p className={LABEL_CLASS}>Doanh thu thuần</p>
                <MoneyValue value={summary?.revenue ?? 0} className={cn("mt-2 block", FIGURE_CLASS)} />
              </div>
              <Tabs value={chartMode} onValueChange={(v) => setChartMode(v as ChartMode)}>
                <TabsList>
                  {CHART_TABS.map((tab) => (
                    <TabsTrigger key={tab.value} value={tab.value} className="text-[13px] transition-colors">
                      {tab.label}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>
            </div>
            <div className="h-80 px-5 pb-4">
              <ColumnBars data={chartData} />
            </div>
          </Card>

          <Card className={cn(CARD_CLASS, "flex flex-col")}>
            <CardHeader className="p-5 pb-3">
              <CardTitle className={CARD_TITLE_CLASS}>Hoạt động gần đây</CardTitle>
            </CardHeader>
            {/* Danh sách cao đúng bằng biểu đồ bên cạnh rồi tự cuộn. */}
            <div className="relative h-80 lg:h-auto lg:min-h-0 lg:flex-1">
              <div className="scrollbar-thin absolute inset-0 overflow-y-auto px-5 pb-2">
                {summary?.recentActivities.length ? (
                  <ul className="divide-y">
                    {summary.recentActivities.map((activity) => {
                      const isCancelled = activity.type === "CANCELLED";
                      return (
                        <li key={`${activity.type}-${activity.id}`} className="py-3">
                          <p className="text-sm leading-5">
                            <span className="font-medium">{activity.userName}</span>{" "}
                            <span className={isCancelled ? "text-destructive" : "text-muted-foreground"}>
                              {isCancelled ? "vừa hủy đơn hàng" : "vừa bán đơn hàng"}
                            </span>
                          </p>
                          <div className="mt-1 flex items-baseline justify-between gap-3">
                            <span className="text-xs text-muted-foreground">
                              {activity.at ? formatRelativeTime(activity.at) : ""}
                            </span>
                            <span className="shrink-0 text-sm font-medium tabular-nums">
                              {formatCurrency(activity.totalAmount)}
                            </span>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="text-sm text-muted-foreground">Chưa có hoạt động nào</p>
                )}
              </div>
            </div>
          </Card>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {isAdmin && (
            <Card className={CARD_CLASS}>
              <CardHeader className={CARD_HEADER_CLASS}>
                <CardTitle className={CARD_TITLE_CLASS}>Doanh thu theo chi nhánh</CardTitle>
                <PeriodSelect period={branchPeriod} />
              </CardHeader>
              <CardContent className="px-5 pb-5">
                {branchComparison?.length ? (
                  <>
                    <p className={LABEL_CLASS}>Tổng</p>
                    <MoneyValue value={branchTotal} className="mt-1 block text-xl font-medium" />
                    <div className="mt-4 flex h-3 gap-0.5 overflow-hidden rounded bg-muted">
                      {branchComparison.map((b, i) =>
                        b.revenue > 0 ? (
                          <div
                            key={b.branchId}
                            title={`${b.branchName}: ${formatFull(b.revenue)} ₫`}
                            className="min-w-[2px] basis-0"
                            style={{ flexGrow: b.revenue, backgroundColor: BRANCH_COLORS[i % BRANCH_COLORS.length] }}
                          />
                        ) : null,
                      )}
                    </div>
                    <ul className="mt-3 divide-y text-sm">
                      {branchComparison.map((b, i) => (
                        <li
                          key={b.branchId}
                          title={`${b.branchName}: ${formatFull(b.revenue)} ₫`}
                          className="flex items-center gap-2 py-2.5"
                        >
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: BRANCH_COLORS[i % BRANCH_COLORS.length] }}
                          />
                          <span className="min-w-0 flex-1 truncate">{b.branchName}</span>
                          <span className="shrink-0 tabular-nums text-muted-foreground">{formatCompact(b.revenue)}</span>
                          <span className="w-12 shrink-0 text-right font-medium tabular-nums">
                            {branchTotal > 0 ? Math.round((b.revenue / branchTotal) * 100) : 0}%
                          </span>
                        </li>
                      ))}
                    </ul>
                  </>
                ) : (
                  <p className={EMPTY_CLASS}>Chưa có dữ liệu</p>
                )}
              </CardContent>
            </Card>
          )}

          <Card className={CARD_CLASS}>
            <CardHeader className={CARD_HEADER_CLASS}>
              <div>
                <CardTitle className={CARD_TITLE_CLASS}>Top nhân viên bán tốt</CardTitle>
                <p className="mt-1 text-xs text-muted-foreground">Tính từ 01/10/2026</p>
              </div>
              <PeriodSelect period={sellerPeriod} />
            </CardHeader>
            <CardContent className="px-5 pb-4">
              {sellerData.length ? (
                <RankedBars items={sellerData} formatLabel={formatCompact} formatTooltip={formatFull} />
              ) : (
                <p className={EMPTY_CLASS}>Chưa có dữ liệu</p>
              )}
              {!!sellerPerformance?.unassignedRevenue && (
                <p className="mt-2 flex justify-between gap-3 border-t pt-3 text-[13px] text-muted-foreground">
                  <span>Chưa chọn người bán</span>
                  <span className="tabular-nums">{formatCompact(sellerPerformance.unassignedRevenue)}</span>
                </p>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card className={CARD_CLASS}>
            <CardHeader className={CARD_HEADER_CLASS}>
              <CardTitle className={cn(CARD_TITLE_CLASS, "shrink-0 whitespace-nowrap")}>Top 10 hàng bán chạy</CardTitle>
              <div className="flex flex-wrap items-center gap-2">
                <Select value={productMetric} onValueChange={(v) => setProductMetric(v as "revenue" | "quantity")}>
                  <SelectTrigger className="h-8 w-[188px] shrink-0 whitespace-nowrap rounded-lg text-[13px] text-muted-foreground shadow-none">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="revenue">Theo doanh thu thuần</SelectItem>
                    <SelectItem value="quantity">Theo số lượng</SelectItem>
                  </SelectContent>
                </Select>
                <PeriodSelect period={productsPeriod} />
              </div>
            </CardHeader>
            <CardContent className="px-5 pb-4">
              {topProductsData.length ? (
                <RankedBars
                  items={topProductsData}
                  formatLabel={productMetric === "quantity" ? String : formatCompact}
                  formatTooltip={productMetric === "quantity" ? String : formatFull}
                />
              ) : (
                <p className={EMPTY_CLASS}>Chưa có dữ liệu</p>
              )}
            </CardContent>
          </Card>

          <Card className={CARD_CLASS}>
            <CardHeader className={CARD_HEADER_CLASS}>
              <CardTitle className={CARD_TITLE_CLASS}>Top 10 khách mua nhiều nhất</CardTitle>
              <PeriodSelect period={customersPeriod} />
            </CardHeader>
            <CardContent className="px-5 pb-4">
              {topCustomersData.length ? (
                <RankedBars items={topCustomersData} formatLabel={formatCompact} formatTooltip={formatFull} />
              ) : (
                <p className={EMPTY_CLASS}>Chưa có dữ liệu</p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
