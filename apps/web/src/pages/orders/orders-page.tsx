import { useEffect, useMemo, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import type { ColumnDef } from "@tanstack/react-table";
import { Ban, ChevronDown, Search, SlidersHorizontal, X } from "lucide-react";
import { hasValidCustomerNoteForDate, type TransferAccount } from "@smartpos/shared";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable } from "@/components/shared/data-table";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DatePicker } from "@/components/shared/date-picker";
import { PrintReceiptDialog } from "@/components/shared/print-receipt-dialog";
import { InvoiceDetailPanel, goodsTotal } from "./invoice-detail-panel";
import { ConfirmPaymentDialog } from "./confirm-payment-dialog";
import { useSearchDropdown } from "@/hooks/use-search-dropdown";
import { useIsMobile } from "@/hooks/use-is-mobile";
import { cn, formatCurrency, formatDateTime } from "@/lib/utils";
import { paymentLabel } from "@/lib/payment";
import { amountStillOwed } from "@/lib/invoice-owed";
import { PERIOD_PRESET_OPTIONS, formatPeriodLabel, getPeriodRange, type PeriodPreset } from "@/lib/period-presets";
import { useReportBranchId } from "@/hooks/use-report-branch-id";
import { mergeSameProductItems, type ReceiptData } from "@/stores/print-receipt-store";
import { usePrintSettingsStore } from "@/stores/print-settings-store";
import { useInvoices, useVoidInvoices } from "@/features/sales/hooks";
import type { InvoiceListItem } from "@/features/sales/api";
import { useUsers } from "@/features/users/hooks";
import { useAuthStore } from "@/stores/auth-store";
import { useBranches } from "@/features/branches/hooks";
import { BranchMark } from "@/components/shared/branch-mark";

// PENDING is not a real method: it stands for one-tap invoices whose payment is still to be confirmed.
type PayMethod = "CASH" | "BANK_TRANSFER" | "CARD" | "DEBT" | "PENDING" | "PARTIAL";
const PAY_METHODS: { value: PayMethod; label: string }[] = [
  { value: "CASH", label: "Tiền mặt" },
  { value: "BANK_TRANSFER", label: "Chuyển khoản" },
  { value: "CARD", label: "Quẹt thẻ" },
  { value: "PENDING", label: "Chờ xác nhận" },
  { value: "PARTIAL", label: "Đơn khách cọc" },
];
// "Ghi nợ" is no longer a filter option, but old invoices may still carry it, so it keeps its label.
const PAY_LABEL = { ...Object.fromEntries(PAY_METHODS.map((m) => [m.value, m.label])), DEBT: "Ghi nợ" } as Record<PayMethod, string>;

// The periods worth a one-tap button on a phone; everything else is under "Bộ lọc".
const QUICK_PERIODS: PeriodPreset[] = ["today", "yesterday", "this_week", "this_month", "last_month"];

// Phone list: one invoice as a card.
function InvoiceCard({ invoice }: { invoice: InvoiceListItem }) {
  const cancelled = invoice.status === "CANCELLED";
  const methods = [...new Set(invoice.payments.map((p) => paymentLabel(p.method, p.transferAccount)))];
  const pill = "rounded-full px-2 py-0.5 text-xs font-medium";
  return (
    <div>
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 text-base font-medium leading-snug">{invoice.customer?.name ?? "Khách lẻ"}</p>
        <p className={cn("shrink-0 text-base font-semibold tabular-nums", cancelled && "text-muted-foreground line-through")}>
          {formatCurrency(invoice.totalAmount)}
        </p>
      </div>
      <p className="mt-0.5 text-xs text-muted-foreground">
        {invoice.code} · {formatDateTime(invoice.createdAt)} · {invoice.createdByName}
        <BranchMark branchId={invoice.branchId} className="ml-2 align-middle" />
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        {cancelled && <span className={cn(pill, "bg-destructive/10 text-destructive")}>Đã hủy</span>}
        {!cancelled && invoice.paymentStatus === "PENDING" && (
          <span className={cn(pill, "bg-amber-100 text-amber-800")}>Chờ xác nhận</span>
        )}
        {!cancelled && invoice.paymentStatus === "PARTIAL" && (
          <span className={cn(pill, "bg-amber-100 text-amber-800")}>Còn thu {formatCurrency(amountStillOwed(invoice))}</span>
        )}
        {methods.length > 0 && <span className="text-xs text-muted-foreground">{methods.join(" · ")}</span>}
      </div>
    </div>
  );
}

function toDateInputValue(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function OrdersPage() {
  const reportBranchId = useReportBranchId();
  const mergeSameItems = usePrintSettingsStore((s) => s.mergeSameItems);
  const [searchParams, setSearchParams] = useSearchParams();
  // Arrived via the POS cart's "XEM NGAY" on the missing-customer-note warning: jump straight to today
  // and layer on that one extra filter, on top of whatever else is picked below.
  const missingNoteOnly = searchParams.get("missingNote") === "1";
  const [preset, setPreset] = useState<PeriodPreset>(missingNoteOnly ? "today" : "this_month");
  useEffect(() => {
    if (missingNoteOnly) setPreset("today");
    // Only react to arriving with the param set (e.g. clicking "XEM NGAY" again from the POS page); once
    // here, the person is free to change the period without it snapping back.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [missingNoteOnly]);
  const [customFrom, setCustomFrom] = useState(() => toDateInputValue(new Date()));
  const [customTo, setCustomTo] = useState(() => toDateInputValue(new Date()));
  const [sellerId, setSellerId] = useState<string>("all");
  const [payMethods, setPayMethods] = useState<Set<PayMethod>>(new Set(PAY_METHODS.map((m) => m.value)));
  const [showCompleted, setShowCompleted] = useState(true);
  const [showCancelled, setShowCancelled] = useState(true);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [confirmingVoid, setConfirmingVoid] = useState(false);
  const [printInvoice, setPrintInvoice] = useState<InvoiceListItem | null>(null);
  const [codeQuery, setCodeQuery] = useState("");
  const [productQuery, setProductQuery] = useState("");
  const [customerQuery, setCustomerQuery] = useState("");
  const [appliedQuery, setAppliedQuery] = useState({ code: "", product: "", customer: "" });
  // Phones have a single search field that looks at code, customer and product at once.
  const [anyQuery, setAnyQuery] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const isMobile = useIsMobile();
  // Arriving from a notification: show just that invoice.
  const { key: visit } = useLocation(); // tapping the same notification again applies it again
  const wantedCode = searchParams.get("q");
  const wantedDay = searchParams.get("day");
  useEffect(() => {
    if (!wantedCode) return;
    // filters left on from before must not hide the invoice that was asked for
    setSellerId("all");
    setPayMethods(new Set(PAY_METHODS.map((m) => m.value)));
    setShowCompleted(true);
    setShowCancelled(true);
    if (wantedDay) {
      setCustomFrom(wantedDay);
      setCustomTo(wantedDay);
      setPreset("custom");
    }
    if (isMobile) setAnyQuery(wantedCode);
    else {
      setCodeQuery(wantedCode);
      setAppliedQuery({ code: wantedCode, product: "", customer: "" });
    }
  }, [wantedCode, wantedDay, visit]); // eslint-disable-line react-hooks/exhaustive-deps
  const { open: searchOpen, openNow: openSearch, closeSoon: closeSearchSoon, closeNow: closeSearchNow } =
    useSearchDropdown();

  const range = useMemo(
    () => getPeriodRange(preset, { from: customFrom, to: customTo }),
    [preset, customFrom, customTo],
  );
  const periodLabel = formatPeriodLabel(preset, range);

  const isAdmin = useAuthStore((s) => s.user?.role === "admin");
  // Only the admin can look at other people's invoices; everyone else is limited to their own by the API.
  const { data: sellers } = useUsers({ enabled: isAdmin });
  const { data: branches } = useBranches();
  const { data: invoices, isLoading } = useInvoices({
    branchId: reportBranchId,
    createdById: isAdmin && sellerId !== "all" ? sellerId : undefined,
    from: range.from.toISOString(),
    to: range.to.toISOString(),
  });

  const filteredInvoices = useMemo(() => {
    const codeQ = appliedQuery.code.trim().toLowerCase();
    const productQ = appliedQuery.product.trim().toLowerCase();
    const customerQ = appliedQuery.customer.trim().toLowerCase();

    return (invoices ?? []).filter((inv) => {
      if (!((inv.status === "COMPLETED" && showCompleted) || (inv.status === "CANCELLED" && showCancelled))) {
        return false;
      }
      // Payment-method filter only bites when at least one method is unticked.
      if (payMethods.size < PAY_METHODS.length) {
        const matches =
          inv.payments.some((p) => payMethods.has(p.method)) ||
          (inv.paymentStatus === "PENDING" && payMethods.has("PENDING")) ||
          (inv.paymentStatus === "PARTIAL" && payMethods.has("PARTIAL"));
        if (!matches) return false;
      }
      if (codeQ && !inv.code.toLowerCase().includes(codeQ)) return false;
      if (
        productQ &&
        !inv.items.some(
          (item) =>
            item.product.name.toLowerCase().includes(productQ) ||
            item.product.sku.toLowerCase().includes(productQ),
        )
      ) {
        return false;
      }
      if (customerQ) {
        const c = inv.customer;
        const matches =
          !!c &&
          (c.name.toLowerCase().includes(customerQ) ||
            c.code.toLowerCase().includes(customerQ) ||
            (c.phone ?? "").includes(customerQ));
        if (!matches) return false;
      }
      const anyQ = anyQuery.trim().toLowerCase();
      if (
        anyQ &&
        ![
          inv.code,
          inv.customer?.name,
          inv.customer?.code,
          inv.customer?.phone,
          ...inv.items.flatMap((item) => [item.product.name, item.product.sku]),
        ].some((text) => text?.toLowerCase().includes(anyQ))
      ) {
        return false;
      }
      // Khách lẻ (no customer attached at all) is exempt — there's no one to write a note about.
      if (missingNoteOnly && (!inv.customer || hasValidCustomerNoteForDate(inv.customer.note, new Date()))) return false;
      return true;
    });
  }, [invoices, showCompleted, showCancelled, appliedQuery, anyQuery, payMethods, missingNoteOnly]);

  // How much of the listed (completed) invoices was paid by each method.
  const byMethod = useMemo(() => {
    const sums = new Map<PayMethod, number>();
    for (const inv of filteredInvoices) {
      if (inv.status !== "COMPLETED") continue;
      for (const p of inv.payments) sums.set(p.method, (sums.get(p.method) ?? 0) + p.amount);
      if (inv.paymentStatus === "PENDING") {
        sums.set("PENDING", (sums.get("PENDING") ?? 0) + inv.totalAmount - inv.depositAmount);
      }
      if (inv.paymentStatus === "PARTIAL") {
        sums.set("PARTIAL", (sums.get("PARTIAL") ?? 0) + amountStillOwed(inv));
      }
    }
    return PAY_METHODS.filter((m) => sums.has(m.value)).map((m) => ({ ...m, amount: sums.get(m.value) ?? 0 }));
  }, [filteredInvoices]);

  function togglePayMethod(method: PayMethod) {
    setPayMethods((prev) => {
      const next = new Set(prev);
      if (next.has(method)) next.delete(method);
      else next.add(method);
      return next;
    });
  }

  function applySearch() {
    setAppliedQuery({ code: codeQuery, product: productQuery, customer: customerQuery });
    closeSearchNow();
  }

  // Cancelled invoices stay in the list (when "Đã hủy" is ticked) so they can still be looked up, but
  // they never happened as revenue or as a real sale — only completed ones count toward the
  // invoice count and total shown here.
  const completedInvoices = useMemo(
    () => filteredInvoices.filter((inv) => inv.status === "COMPLETED"),
    [filteredInvoices],
  );
  const total = useMemo(
    () => completedInvoices.reduce((sum, inv) => sum + inv.totalAmount, 0),
    [completedInvoices],
  );

  const allSelected = filteredInvoices.length > 0 && filteredInvoices.every((inv) => selectedIds.has(inv.id));

  function toggleOne(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAll() {
    setSelectedIds((prev) => {
      if (allSelected) return new Set();
      return new Set(filteredInvoices.map((inv) => inv.id));
    });
  }

  function buildReceiptData(inv: InvoiceListItem): ReceiptData {
    let items = inv.items.map((item) => ({
      productId: item.productId,
      name: item.product.name,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      discount: item.discount,
      lineTotal: item.lineTotal,
    }));
    if (mergeSameItems) items = mergeSameProductItems(items);

    const branch = branches?.find((b) => b.id === inv.branchId);

    return {
      storeName: branch?.name ?? "SmartPOS",
      storeAddress: branch?.address,
      storePhone: branch?.phone,
      code: inv.code,
      date: inv.completedAt ?? inv.createdAt,
      cashierName: inv.createdByName,
      customerName: inv.customer?.name,
      customerPhone: inv.customer?.phone,
      items,
      subTotal: inv.subTotal,
      discountAmount: inv.discountAmount,
      totalAmount: inv.totalAmount,
      payments: inv.payments,
    };
  }

  const voidInvoices = useVoidInvoices();
  const userId = useAuthStore((s) => s.user?.id);
  const [confirmInvoice, setConfirmInvoice] = useState<InvoiceListItem | null>(null);
  const vnDay = (iso: string) => new Date(new Date(iso).getTime() + 7 * 3600_000).toISOString().slice(0, 10);
  // Admin: any invoice, any time. Staff: only their own, on the day it was issued.
  const [addInvoice, setAddInvoice] = useState<InvoiceListItem | null>(null);
  // Collecting the rest of a partly paid invoice: admin or the seller who issued it, on any later day.
  const canAddPayment = (inv: InvoiceListItem) =>
    inv.status === "COMPLETED" && inv.paymentStatus === "PARTIAL" && (isAdmin || inv.createdById === userId);
  // Confirming payment is one-shot for a regular account: once THEY have confirmed a "Chờ xác nhận"
  // invoice, this can't be opened again for it. The admin keeps unrestricted access (any invoice, any
  // time) to make genuine corrections.
  const canConfirmPayment = (inv: InvoiceListItem) =>
    inv.status === "COMPLETED" &&
    (isAdmin ||
      (inv.paymentStatus === "PENDING" &&
        inv.createdById === userId &&
        vnDay(inv.completedAt ?? inv.createdAt) === vnDay(new Date().toISOString())));

  function confirmVoid() {
    voidInvoices.mutate([...selectedIds], {
      onSuccess: () => {
        setSelectedIds(new Set());
        setConfirmingVoid(false);
      },
    });
  }

  const columns: ColumnDef<InvoiceListItem, any>[] = [
    {
      id: "select",
      header: () => <input type="checkbox" checked={allSelected} onChange={toggleAll} />,
      cell: ({ row }) => (
        <input
          type="checkbox"
          checked={selectedIds.has(row.original.id)}
          onClick={(e) => e.stopPropagation()}
          onChange={() => toggleOne(row.original.id)}
        />
      ),
    },
    {
      accessorKey: "code",
      header: "Mã hóa đơn",
      cell: ({ row }) => (
        <div>
          {row.original.code}
          <BranchMark branchId={row.original.branchId} className="mt-0.5 flex text-xs text-muted-foreground" />
        </div>
      ),
    },
    {
      id: "createdAt",
      header: "Thời gian",
      cell: ({ row }) => formatDateTime(row.original.createdAt),
    },
    {
      id: "customer",
      header: "Khách hàng",
      cell: ({ row }) => (
        <div className="min-w-[140px] max-w-[220px] whitespace-normal leading-tight">
          <p className="font-medium">{row.original.customer?.name ?? "Khách lẻ"}</p>
          {row.original.customer?.code && (
            <p className="mt-0.5 text-xs text-muted-foreground">{row.original.customer.code}</p>
          )}
        </div>
      ),
    },
    { accessorKey: "createdByName", header: "Người bán" },
    {
      id: "paymentMethod",
      header: "Thanh toán",
      // đơn bình thường chỉ ghi cách trả tiền; chỉ đơn hủy, chờ xác nhận, còn nợ mới được tô màu
      cell: ({ row }) => {
        if (row.original.status === "CANCELLED") {
          return (
            <span className="rounded-full bg-destructive/10 px-2 py-0.5 text-xs font-medium text-destructive">Đã hủy</span>
          );
        }
        if (row.original.paymentStatus === "PENDING") {
          return (
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">Chờ xác nhận</span>
          );
        }
        // One line per method with its amount, so a split payment shows how much was cash and how much transfer.
        // a transfer to the personal (CN) and one to the business (HKD) account are separate lines
        const byMethod = new Map<string, number>();
        for (const p of row.original.payments) {
          const key = `${p.method}|${p.transferAccount ?? ""}`;
          byMethod.set(key, (byMethod.get(key) ?? 0) + p.amount);
        }
        if (byMethod.size === 0) return "";
        const partial = row.original.paymentStatus === "PARTIAL";
        // a partly paid invoice always lists its amounts, so the deposit is visible next to what is still owed
        const labelOf = (key: string) => {
          const [method, account] = key.split("|");
          return paymentLabel(method!, (account || null) as TransferAccount | null);
        };
        if (byMethod.size === 1 && !partial) return labelOf([...byMethod.keys()][0]!);
        return (
          <div className="leading-tight">
            {[...byMethod.entries()].map(([m, amount]) => (
              <p key={m}>
                {labelOf(m)} <span className="tabular-nums">{amount.toLocaleString("vi-VN")}</span>
              </p>
            ))}
            {partial && (
              <p className="mt-0.5 text-xs font-medium text-amber-700">
                Đơn khách cọc · còn {amountStillOwed(row.original).toLocaleString("vi-VN")}
              </p>
            )}
          </div>
        );
      },
    },
    {
      id: "subTotal",
      header: () => <p className="text-right">Tiền hàng</p>,
      cell: ({ row }) => (
        <p className={cn("text-right tabular-nums text-muted-foreground", row.original.status === "CANCELLED" && "line-through")}>
          {goodsTotal(row.original).toLocaleString("vi-VN")}
        </p>
      ),
    },
    {
      id: "paidAmount",
      header: () => <p className="text-right">Khách đã trả</p>,
      cell: ({ row }) => (
        <p className={cn("text-right font-semibold tabular-nums", row.original.status === "CANCELLED" && "text-muted-foreground line-through")}>
          {row.original.paidAmount.toLocaleString("vi-VN")}
        </p>
      ),
    },
  ];

  const activeFilters =
    (payMethods.size < PAY_METHODS.length ? 1 : 0) + (sellerId !== "all" ? 1 : 0) + (showCompleted && showCancelled ? 0 : 1);

  const filterFields = (
    <>
      <div className="space-y-2">
        <p className="text-sm font-semibold">Thời gian</p>
        <Select value={preset} onValueChange={(v) => setPreset(v as PeriodPreset)}>
          <SelectTrigger>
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
          <div className="space-y-2">
            <DatePicker value={customFrom} onChange={setCustomFrom} className="w-full" />
            <DatePicker value={customTo} onChange={setCustomTo} className="w-full" />
          </div>
        )}
      </div>

      {isAdmin && (
        <div className="space-y-2">
          <p className="text-sm font-semibold">Người bán</p>
          <Select value={sellerId} onValueChange={setSellerId}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tất cả</SelectItem>
              {sellers?.map((seller) => (
                <SelectItem key={seller.id} value={seller.id}>
                  {seller.username}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      <div className="space-y-2 touch:space-y-0">
        <p className="text-sm font-semibold leading-tight">Phương thức thanh toán</p>
        {PAY_METHODS.map((m) => (
          <label key={m.value} className="flex items-center gap-2 text-sm touch:h-10 touch:gap-3">
            <input type="checkbox" checked={payMethods.has(m.value)} onChange={() => togglePayMethod(m.value)} />
            {m.label}
          </label>
        ))}
      </div>

      <div className="space-y-2 touch:space-y-0">
        <p className="text-sm font-semibold">Trạng thái hóa đơn</p>
        <label className="flex items-center gap-2 text-sm touch:h-10 touch:gap-3">
          <input type="checkbox" checked={showCompleted} onChange={(e) => setShowCompleted(e.target.checked)} />
          Hoàn thành
        </label>
        <label className="flex items-center gap-2 text-sm touch:h-10 touch:gap-3">
          <input type="checkbox" checked={showCancelled} onChange={(e) => setShowCancelled(e.target.checked)} />
          Đã hủy
        </label>
      </div>
    </>
  );

  // tên ngắn trên hai nút chọn nhiều
  const payText =
    payMethods.size === PAY_METHODS.length
      ? "Mọi cách trả"
      : payMethods.size === 1
        ? PAY_LABEL[[...payMethods][0]!]
        : `${payMethods.size} cách trả`;
  const statusText =
    showCompleted && showCancelled ? "Mọi trạng thái" : showCompleted ? "Hoàn thành" : showCancelled ? "Đã hủy" : "Chưa chọn";
  const menuButton = (label: string, changed: boolean) => (
    <DropdownMenuTrigger asChild>
      <Button variant="outline" className={cn("gap-2 bg-card font-normal", changed && "border-primary text-primary")}>
        {label}
        <ChevronDown className="h-4 w-4 opacity-50" />
      </Button>
    </DropdownMenuTrigger>
  );

  function resetFilters() {
    setSellerId("all");
    setPayMethods(new Set(PAY_METHODS.map((m) => m.value)));
    setShowCompleted(true);
    setShowCancelled(true);
  }

  return (
    <div className="space-y-3">
      <PageHeader
        title="Đơn hàng"
        actions={
          !isMobile && isAdmin && selectedIds.size > 0 ? (
            <Button variant="destructive" className="gap-1.5" onClick={() => setConfirmingVoid(true)}>
              <Ban className="h-4 w-4" />
              Hủy đơn ({selectedIds.size})
            </Button>
          ) : undefined
        }
      />

      {missingNoteOnly && (
        <div className="flex items-center justify-between gap-3 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          <span>Đang lọc: hóa đơn hôm nay chưa ghi chú thông tin khách hàng</span>
          <Button
            size="sm"
            variant="ghost"
            className="h-7 shrink-0 gap-1 text-amber-900 hover:bg-amber-100"
            onClick={() => setSearchParams((prev) => { const p = new URLSearchParams(prev); p.delete("missingNote"); return p; })}
          >
            <X className="h-3.5 w-3.5" /> Bỏ lọc
          </Button>
        </div>
      )}

      {isMobile && (
        <>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                value={anyQuery}
                onChange={(e) => setAnyQuery(e.target.value)}
                placeholder="Mã đơn, khách, tên hàng"
                className="bg-card pl-9"
              />
            </div>
            <Button variant="outline" className="shrink-0 gap-1.5 bg-card px-3" onClick={() => setFiltersOpen(true)}>
              <SlidersHorizontal className="h-4 w-4" />
              Lọc{activeFilters > 0 && ` (${activeFilters})`}
            </Button>
          </div>

          <div className="scrollbar-none -mx-3 flex gap-1.5 overflow-x-auto px-3">
            {PERIOD_PRESET_OPTIONS.filter((o) => QUICK_PERIODS.includes(o.value) || o.value === preset).map((o) => (
              <button
                key={o.value}
                type="button"
                onClick={() => (o.value === "custom" ? setFiltersOpen(true) : setPreset(o.value))}
                className={cn(
                  "h-10 shrink-0 grow rounded-full border bg-card px-3 text-sm",
                  preset === o.value && "border-primary bg-primary font-medium text-primary-foreground",
                )}
              >
                {o.label}
              </button>
            ))}
          </div>

          <div className="rounded-xl border bg-card p-3">
            <p className="text-xs text-muted-foreground">
              {periodLabel} · {completedInvoices.length} hóa đơn
            </p>
            <p className="mt-0.5 text-2xl font-semibold tabular-nums">{formatCurrency(total)}</p>
            {byMethod.length > 0 && (
              <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 border-t pt-2">
                {byMethod.map((m) => {
                  const body = (
                    <>
                      {m.label}
                      <span className="text-sm font-medium tabular-nums text-foreground">{formatCurrency(m.amount)}</span>
                    </>
                  );
                  // the two that still need someone to act: tap to list just those, tap again for all
                  if (m.value !== "PENDING" && m.value !== "PARTIAL") {
                    return (
                      <p key={m.value} className="flex flex-col text-xs text-muted-foreground">
                        {body}
                      </p>
                    );
                  }
                  const only = payMethods.size === 1 && payMethods.has(m.value);
                  return (
                    <button
                      key={m.value}
                      type="button"
                      aria-pressed={only}
                      onClick={() => setPayMethods(new Set(only ? PAY_METHODS.map((p) => p.value) : [m.value]))}
                      className={cn(
                        "relative -mx-2 flex flex-col rounded-lg border border-transparent bg-amber-50 px-2 py-1 text-left text-xs text-muted-foreground",
                        only && "border-amber-500",
                      )}
                    >
                      {body}
                      <span className="absolute right-2 top-1 text-amber-800">{only ? "Bỏ lọc" : "Lọc"}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <Dialog open={filtersOpen} onOpenChange={setFiltersOpen}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Bộ lọc</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">{filterFields}</div>
              <Button onClick={() => setFiltersOpen(false)}>Xem {filteredInvoices.length} hóa đơn</Button>
            </DialogContent>
          </Dialog>
        </>
      )}

      <div className="min-w-0 space-y-3">
          {!isMobile && (
            <>
          <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={codeQuery}
              onChange={(e) => setCodeQuery(e.target.value)}
              onFocus={openSearch}
              onBlur={() => closeSearchSoon()}
              onKeyDown={(e) => e.key === "Enter" && applySearch()}
              placeholder="Theo mã hóa đơn"
              className="bg-card pl-9 pr-10"
            />
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => (searchOpen ? closeSearchNow() : openSearch())}
              className="absolute right-2.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded text-muted-foreground hover:bg-accent"
            >
              <SlidersHorizontal className="h-4 w-4" />
            </button>

            {searchOpen && (
              <div className="absolute left-0 top-full z-30 mt-1 w-full min-w-[320px] space-y-2 rounded-md border bg-popover p-3 shadow-lg">
                <Input
                  value={codeQuery}
                  onChange={(e) => setCodeQuery(e.target.value)}
                  onFocus={openSearch}
                  onBlur={() => closeSearchSoon()}
                  onKeyDown={(e) => e.key === "Enter" && applySearch()}
                  placeholder="Theo mã hóa đơn"
                />
                <Input
                  value={productQuery}
                  onChange={(e) => setProductQuery(e.target.value)}
                  onFocus={openSearch}
                  onBlur={() => closeSearchSoon()}
                  onKeyDown={(e) => e.key === "Enter" && applySearch()}
                  placeholder="Theo mã, tên hàng"
                />
                <Input
                  value={customerQuery}
                  onChange={(e) => setCustomerQuery(e.target.value)}
                  onFocus={openSearch}
                  onBlur={() => closeSearchSoon()}
                  onKeyDown={(e) => e.key === "Enter" && applySearch()}
                  placeholder="Theo mã, tên, số điện thoại khách hàng"
                />
                <div className="flex justify-end gap-2 pt-1">
                  <Button variant="outline" size="sm" onMouseDown={(e) => e.preventDefault()} onClick={closeSearchNow}>
                    Mở rộng
                  </Button>
                  <Button size="sm" onMouseDown={(e) => e.preventDefault()} onClick={applySearch}>
                    Tìm kiếm
                  </Button>
                </div>
              </div>
            )}
          </div>


            <Select value={preset} onValueChange={(v) => setPreset(v as PeriodPreset)}>
              <SelectTrigger aria-label="Thời gian" className="w-40 bg-card">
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
              <>
                <DatePicker value={customFrom} onChange={setCustomFrom} className="w-36" />
                <DatePicker value={customTo} onChange={setCustomTo} className="w-36" />
              </>
            )}

            {isAdmin && (
              <Select value={sellerId} onValueChange={setSellerId}>
                <SelectTrigger aria-label="Người bán" className={cn("w-44 bg-card", sellerId !== "all" && "border-primary text-primary")}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Mọi người bán</SelectItem>
                  {sellers?.map((seller) => (
                    <SelectItem key={seller.id} value={seller.id}>
                      {seller.username}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            <DropdownMenu>
              {menuButton(payText, payMethods.size < PAY_METHODS.length)}
              <DropdownMenuContent align="start" className="w-52">
                {PAY_METHODS.map((m) => (
                  <DropdownMenuCheckboxItem
                    key={m.value}
                    checked={payMethods.has(m.value)}
                    onSelect={(e) => e.preventDefault()}
                    onCheckedChange={() => togglePayMethod(m.value)}
                  >
                    {m.label}
                  </DropdownMenuCheckboxItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>

            <DropdownMenu>
              {menuButton(statusText, !(showCompleted && showCancelled))}
              <DropdownMenuContent align="start" className="w-44">
                <DropdownMenuCheckboxItem checked={showCompleted} onSelect={(e) => e.preventDefault()} onCheckedChange={(v) => setShowCompleted(v === true)}>
                  Hoàn thành
                </DropdownMenuCheckboxItem>
                <DropdownMenuCheckboxItem checked={showCancelled} onSelect={(e) => e.preventDefault()} onCheckedChange={(v) => setShowCancelled(v === true)}>
                  Đã hủy
                </DropdownMenuCheckboxItem>
              </DropdownMenuContent>
            </DropdownMenu>

            {activeFilters > 0 && (
              <Button variant="ghost" className="gap-1 text-muted-foreground" onClick={resetFilters}>
                <X className="h-4 w-4" /> Bỏ lọc
              </Button>
            )}
          </div>

          {/* tổng tiền là số to nhất; hai ô còn việc phải làm thì bấm được để lọc */}
          <div className="flex flex-wrap items-stretch rounded-lg border bg-card">
            <div className="min-w-[220px] border-r px-4 py-2">
              <p className="text-xs text-muted-foreground">
                {periodLabel} · {completedInvoices.length} hóa đơn
              </p>
              <p className="text-xl font-semibold tabular-nums">{formatCurrency(total)}</p>
            </div>
            {byMethod.map((m) => {
              const actionable = m.value === "PENDING" || m.value === "PARTIAL";
              const only = payMethods.size === 1 && payMethods.has(m.value);
              const body = (
                <>
                  <span className={cn("block text-xs", actionable ? "text-amber-700" : "text-muted-foreground")}>
                    {m.label}
                    {actionable && <span className="ml-1.5 underline underline-offset-2">{only ? "bỏ lọc" : "xem"}</span>}
                  </span>
                  <span className="block text-base font-medium leading-7 tabular-nums">{formatCurrency(m.amount)}</span>
                </>
              );
              return actionable ? (
                <button
                  key={m.value}
                  type="button"
                  aria-pressed={only}
                  onClick={() => setPayMethods(new Set(only ? PAY_METHODS.map((p) => p.value) : [m.value]))}
                  className={cn("px-4 py-2 text-left hover:bg-amber-50", only && "bg-amber-50")}
                >
                  {body}
                </button>
              ) : (
                <div key={m.value} className="px-4 py-2">
                  {body}
                </div>
              );
            })}
          </div>
            </>
          )}
          <DataTable
            columns={isAdmin ? columns : columns.filter((c) => c.id !== "select")}
            compact
            data={filteredInvoices}
            isLoading={isLoading}
            emptyMessage="Không có hóa đơn nào"
            onRowClick={(row) => setExpandedId((prev) => (prev === row.id ? null : row.id))}
            isRowSelected={(row) => row.id === expandedId}
            renderExpandedRow={(row) => (
              <InvoiceDetailPanel
                invoice={row}
                branchName={branches?.find((b) => b.id === row.branchId)?.name}
                onPrint={() => setPrintInvoice(row)}
                onConfirmPayment={canConfirmPayment(row) ? () => setConfirmInvoice(row) : undefined}
                onAddPayment={canAddPayment(row) ? () => setAddInvoice(row) : undefined}
                stillOwed={row.paymentStatus === "PARTIAL" ? amountStillOwed(row) : 0}
                onVoid={
                  isAdmin
                    ? () => {
                        setSelectedIds(new Set([row.id]));
                        setConfirmingVoid(true);
                      }
                    : undefined
                }
              />
            )}
            renderCard={(row) => <InvoiceCard invoice={row} />}
          />
      </div>

      <Dialog open={confirmingVoid} onOpenChange={setConfirmingVoid}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Hủy hóa đơn</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Bạn có chắc chắn muốn hủy <span className="font-medium text-foreground">{selectedIds.size}</span>{" "}
            hóa đơn đã chọn? Hóa đơn sẽ chuyển sang trạng thái "Đã hủy" — tồn kho và công nợ liên quan (nếu
            có) sẽ được hoàn trả tự động. Hành động này không thể hoàn tác.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmingVoid(false)}>
              Đóng
            </Button>
            <Button variant="destructive" onClick={confirmVoid} disabled={voidInvoices.isPending}>
              {voidInvoices.isPending ? "Đang hủy..." : "Hủy hóa đơn"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmPaymentDialog invoice={confirmInvoice} isAdmin={isAdmin} onClose={() => setConfirmInvoice(null)} />
      <ConfirmPaymentDialog invoice={addInvoice} isAdmin={isAdmin} mode="add" onClose={() => setAddInvoice(null)} />

      <PrintReceiptDialog
        open={!!printInvoice}
        onOpenChange={(o) => !o && setPrintInvoice(null)}
        data={printInvoice ? buildReceiptData(printInvoice) : null}
      />
    </div>
  );
}
