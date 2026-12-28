import { useEffect, useRef, useState } from "react";
import { useHotkeys } from "react-hotkeys-hook";
import { ArrowLeft, ChevronRight, LayoutGrid, Printer, ShoppingBag } from "lucide-react";
import type { CustomerSummary } from "@smartpos/shared";
import { useAuthStore } from "@/stores/auth-store";
import { usePosStore, getActiveTab, getLineTotal, getLineUnitDiscount } from "@/stores/pos-store";
import { useCreateDraftInvoice, useCheckoutInvoice } from "@/features/sales/hooks";
import { useBranches } from "@/features/branches/hooks";
import { useIsMobile } from "@/hooks/use-is-mobile";
import { toast } from "@/stores/toast-store";
import { cn, formatCurrency } from "@/lib/utils";
import { quickAddDefaults } from "@/lib/quick-add-customer";
import { UserMenu } from "@/components/shared/user-menu";
import { Sidebar } from "@/components/layout/sidebar";
import { BottomNav } from "@/components/layout/bottom-nav";
import { Button } from "@/components/ui/button";
import { PrintReceiptDialog } from "@/components/shared/print-receipt-dialog";
import { usePrintReceiptStore, mergeSameProductItems, type ReceiptData } from "@/stores/print-receipt-store";
import { usePrintSettingsStore } from "@/stores/print-settings-store";
import { InvoiceTabsBar } from "./invoice-tabs-bar";
import { ProductQuickSearch } from "./product-quick-search";
import { ProductPicker } from "./product-grid-panel";
import { CartPanel, MobileCart } from "./cart-panel";
import { CustomerSearchBox } from "./customer-search-box";
import { PosReminders } from "./pos-reminders";
import { CustomerFormDialog } from "@/components/shared/customer-form-dialog";
import { PrintSettingsPopover } from "./print-settings-popover";
import { DemoButtons } from "@/demo/idea-panel";
import { ReceiptSummary } from "@/demo/receipt";
import { FocusValue } from "@/demo/focus-value";
import { useIdea } from "@/demo/ideas";
import { BranchMark } from "@/demo/branch-mark";

export function PosPage() {
  const activeBranchId = useAuthStore((s) => s.activeBranchId);
  const username = useAuthStore((s) => s.user?.username) ?? "";
  const isMobile = useIsMobile();
  const slip = useIdea("phieu");
  const [menuOpen, setMenuOpen] = useState(false);
  // Phones show one thing at a time: the product list, or the cart.
  const [view, setView] = useState<"products" | "cart">("products");
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const tabs = usePosStore((s) => s.tabs);
  const activeTabId = usePosStore((s) => s.activeTabId);
  const setCustomer = usePosStore((s) => s.setCustomer);
  const resetTab = usePosStore((s) => s.resetTab);

  const tab = tabs.find((t) => t.id === activeTabId) ?? tabs[0]!;

  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickAddQuery, setQuickAddQuery] = useState("");
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [receiptData, setReceiptData] = useState<ReceiptData | null>(null);
  const [printSettingsOpen, setPrintSettingsOpen] = useState(false);

  const productSearchRef = useRef<HTMLInputElement>(null);
  const customerSearchRef = useRef<HTMLInputElement>(null);
  // Guards against a double tap issuing the same sale twice while the first one is still being saved.
  const issuingRef = useRef(false);

  const createDraft = useCreateDraftInvoice();
  const checkout = useCheckoutInvoice();
  const issuing = createDraft.isPending || checkout.isPending;
  const { data: branches } = useBranches();
  const printReceipt = usePrintReceiptStore((s) => s.print);
  const { autoPrint, mergeSameItems, receiptBranchId } = usePrintSettingsStore();
  // The invoice itself always posts against activeBranchId (stock, reporting);
  // receiptBranchId only controls whose name/address/phone print on the
  // receipt, for a shared till that serves 3 physical stores.
  const printBranch = branches?.find((b) => b.id === (receiptBranchId ?? activeBranchId));

  useHotkeys(
    "f3",
    (e) => {
      e.preventDefault();
      productSearchRef.current?.focus();
    },
    { enableOnFormTags: true },
  );
  useHotkeys(
    "f4",
    (e) => {
      e.preventDefault();
      customerSearchRef.current?.focus();
    },
    { enableOnFormTags: true },
  );
  useHotkeys(
    "f8",
    (e) => {
      e.preventDefault();
      handleOpenCheckout();
    },
    { enableOnFormTags: true },
  );

  function handleOpenCheckout() {
    const currentTab = getActiveTab();
    if (issuingRef.current || currentTab.items.length === 0 || !activeBranchId) return;
    if (!currentTab.fitterId) {
      toast({
        title: "Thiếu thông tin bán hàng",
        description: "Vui lòng chọn người đo mắt trước khi ra hóa đơn",
        variant: "destructive",
      });
      return;
    }
    if (currentTab.items.some((line) => !line.sellerId)) {
      toast({
        title: "Thiếu thông tin bán hàng",
        description: "Vui lòng chọn người bán hàng cho tất cả sản phẩm trước khi ra hóa đơn",
        variant: "destructive",
      });
      return;
    }

    issuingRef.current = true;
    createDraft.mutate(
      {
        branchId: activeBranchId,
        customerId: currentTab.customer?.id,
        saleMode: currentTab.saleMode,
        note: currentTab.note,
        discountAmount: currentTab.discountAmount,
        fitterId: currentTab.fitterId,
        items: currentTab.items.map((line) => ({
          productId: line.productId,
          quantity: line.quantity,
          unitPrice: line.unitPrice,
          discount: getLineUnitDiscount(line) * line.quantity,
          sellerId: line.sellerId,
        })),
      },
      {
        onSuccess: (invoice) => finishCheckout(invoice.id),
        onError: () => {
          issuingRef.current = false;
          toast({ title: "Không thể tạo hóa đơn", variant: "destructive" });
        },
      },
    );
  }

  // One tap: the invoice is issued straight away with no payment questions. How it was paid
  // (cash, transfer, split...) is confirmed afterwards from Đơn hàng.
  function finishCheckout(invoiceId: string) {
    checkout.mutate(
      { id: invoiceId, input: { payments: [] } },
      {
        onSettled: () => {
          issuingRef.current = false;
        },
        onSuccess: (invoice) => {
          let items = tab.items.map((line) => ({
            productId: line.productId,
            name: line.name,
            quantity: line.quantity,
            unitPrice: line.unitPrice,
            discount: getLineUnitDiscount(line) * line.quantity,
            lineTotal: getLineTotal(line),
          }));
          if (mergeSameItems) items = mergeSameProductItems(items);

          const receipt: ReceiptData = {
            storeName: printBranch?.name || "SmartPOS",
            storeAddress: printBranch?.address,
            storePhone: printBranch?.phone,
            code: invoice.code,
            date: invoice.completedAt ?? new Date().toISOString(),
            cashierName: username,
            customerName: tab.customer?.name,
            customerPhone: tab.customer?.phone,
            items,
            subTotal: tab.items.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0),
            discountAmount: tab.discountAmount,
            totalAmount: total,
            payments: [],
          };
          resetTab(tab.id);
          setView("products");
          if (autoPrint) {
            printReceipt(receipt);
            toast({ title: "Đã ra hóa đơn", description: "Đã in hóa đơn tự động", variant: "success" });
          } else {
            setReceiptData(receipt);
            setReceiptOpen(true);
          }
        },
      },
    );
  }

  const total = Math.max(0, tab.items.reduce((sum, item) => sum + getLineTotal(item), 0) - tab.discountAmount);
  const quantity = tab.items.reduce((sum, item) => sum + item.quantity, 0);
  const missing = [
    !tab.fitterId && "người đo mắt",
    tab.items.some((line) => !line.sellerId) && "người bán",
  ].filter(Boolean) as string[];

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenuOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  const headerButton =
    "flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-primary-foreground/80 hover:bg-white/10 hover:text-primary-foreground touch:h-11 touch:w-11";

  const printButton = (
    <div className="relative">
      <button type="button" title="Thiết lập in" onClick={() => setPrintSettingsOpen((v) => !v)} className={cn(headerButton, "relative")}>
        <Printer className="h-5 w-5" />
        {autoPrint && (
          <span className="absolute right-0 top-0 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-destructive text-[9px] font-semibold text-destructive-foreground">
            A
          </span>
        )}
      </button>
      <PrintSettingsPopover open={printSettingsOpen} onOpenChange={setPrintSettingsOpen} />
    </div>
  );

  const customerBox = (
    <CustomerSearchBox
      ref={customerSearchRef}
      customer={tab.customer}
      onSelect={(c) => setCustomer(tab.id, c)}
      onRequestQuickAdd={(query) => {
        setQuickAddQuery(query);
        setQuickAddOpen(true);
      }}
    />
  );

  const checkoutButton = (
    <div>
      {isMobile && (
        <div className="flex justify-center">
          <BranchMark branchId={activeBranchId} prefix="Đơn tính cho " className="mb-1.5 text-[13px] text-muted-foreground" />
        </div>
      )}
      {tab.items.length > 0 && missing.length > 0 && (
        <p className="mb-1.5 text-center text-[13px] text-amber-700">Còn thiếu: {missing.join(", ")}</p>
      )}
      <Button size="lg" className="w-full text-base font-semibold" disabled={tab.items.length === 0 || issuing} onClick={handleOpenCheckout}>
        {issuing ? "Đang ra hóa đơn..." : "Ra hóa đơn"}
        {!isMobile && !issuing && (
          <kbd className="ml-2 rounded border border-primary-foreground/40 px-1.5 font-sans text-[11px] font-medium touch:hidden">F8</kbd>
        )}
      </Button>
    </div>
  );

  const userMenu = <UserMenu className="text-primary-foreground hover:bg-white/10 hover:text-primary-foreground" />;

  return (
    <div className="flex h-full flex-col">
      {/* Same navigation as the back-office sidebar, slid over the POS; only shows pages this account may open. */}
      {menuOpen && (
        <div className="fixed inset-0 z-50 flex" onClick={() => setMenuOpen(false)}>
          <div className="h-full shadow-xl" onClick={(e) => (e.target as HTMLElement).closest("a") && setMenuOpen(false)}>
            <Sidebar />
          </div>
          <div className="flex-1 bg-black/40" />
        </div>
      )}

      <div className="pos-header shrink-0 bg-primary pt-safe">
        <div className="flex h-14 items-center gap-2 px-2">
          {isMobile ? (
            view === "cart" && (
              <button type="button" aria-label="Quay lại chọn sản phẩm" onClick={() => setView("products")} className={headerButton}>
                <ArrowLeft className="h-5 w-5" />
              </button>
            )
          ) : (
            <>
              <button type="button" onClick={() => setMenuOpen(true)} className={headerButton} title="Menu">
                <LayoutGrid className="h-5 w-5" />
              </button>
              <ProductQuickSearch ref={productSearchRef} className="w-full max-w-xs" />
            </>
          )}
          <InvoiceTabsBar />
          {!isMobile && (
            <BranchMark
              branchId={activeBranchId}
              prefix="Bán cho "
              className="h-8 shrink-0 rounded-full bg-white/10 px-3 text-[13px] font-medium text-primary-foreground"
            />
          )}
          <div className="flex shrink-0 items-center gap-1">
            <DemoButtons search={!isMobile} className="text-primary-foreground/80 hover:bg-white/10 hover:text-primary-foreground" />
            {printButton}
            {userMenu}
          </div>
        </div>
        {isMobile && view === "products" && (
          <div className="px-2 pb-2">
            <ProductQuickSearch ref={productSearchRef} />
          </div>
        )}
      </div>

      {isMobile ? (
        view === "products" ? (
          <>
            <PosReminders compact />
            <ProductPicker tab={tab} layout="list" categoryId={categoryId} onCategoryChange={setCategoryId} />
            <div className="shrink-0 border-t bg-card px-3 py-2">
              <button
                type="button"
                onClick={() => setView("cart")}
                className={cn(
                  "flex h-12 w-full items-center gap-3 rounded-xl px-4 text-sm",
                  tab.items.length > 0 ? "bg-primary text-primary-foreground" : "border text-muted-foreground",
                )}
              >
                <span className="relative">
                  <ShoppingBag className="h-5 w-5" />
                  {quantity > 0 && (
                    <span className="absolute -right-2 -top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-card px-1 text-[10px] font-semibold text-primary">
                      {quantity}
                    </span>
                  )}
                </span>
                <span className="min-w-0 flex-1 truncate text-left font-medium">
                  {tab.customer?.name ?? (tab.items.length > 0 ? "Xem giỏ hàng" : "Giỏ hàng trống, chọn khách")}
                </span>
                {tab.items.length > 0 && (
                  <FocusValue value={total} className="text-base font-semibold tabular-nums">
                    {formatCurrency(total)}
                  </FocusValue>
                )}
                <ChevronRight className="h-4 w-4 shrink-0" />
              </button>
            </div>
            <BottomNav />
          </>
        ) : (
          <>
            <div className="shrink-0 border-b p-2">{customerBox}</div>
            <MobileCart key={tab.id} tab={tab} onBrowse={() => setView("products")} />
            <div className="shrink-0 border-t bg-card px-3 pt-2 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
              {slip ? (
                <div className="mb-2">
                  <ReceiptSummary tab={tab} total={total} compact />
                </div>
              ) : (
                <div className="mb-2 flex items-baseline justify-between">
                  <span className="text-sm text-muted-foreground">Tổng tiền hàng</span>
                  <span className="text-2xl font-semibold tabular-nums text-primary">{formatCurrency(total)}</span>
                </div>
              )}
              {checkoutButton}
            </div>
          </>
        )
      ) : (
        <div className="flex min-h-0 flex-1 overflow-hidden">
          <div className="flex min-w-0 flex-[3] flex-col lg:min-w-[420px]">
            <CartPanel key={tab.id} tab={tab} />
            <PosReminders />
            {slip ? (
              <div className="shrink-0 bg-muted/60 px-3 pb-2 pt-1.5">
                <ReceiptSummary tab={tab} total={total} />
              </div>
            ) : (
              <div className="flex shrink-0 items-center justify-between border-t px-4 py-4">
                <span className="text-base font-medium text-muted-foreground">Tổng tiền hàng</span>
                <span className="text-2xl font-semibold tabular-nums text-primary">{formatCurrency(total)}</span>
              </div>
            )}
          </div>
          <div className="flex min-w-[300px] flex-[2] flex-col border-l lg:min-w-[360px]">
            <div className="shrink-0 border-b p-2">{customerBox}</div>
            <ProductPicker tab={tab} layout="grid" categoryId={categoryId} onCategoryChange={setCategoryId} />
            <div className="shrink-0 border-t p-2">{checkoutButton}</div>
          </div>
        </div>
      )}

      <CustomerFormDialog
        open={quickAddOpen}
        onOpenChange={setQuickAddOpen}
        onCreated={(customer: CustomerSummary) => setCustomer(tab.id, customer)}
        defaultValues={quickAddDefaults(quickAddQuery)}
      />

      <PrintReceiptDialog
        open={receiptOpen}
        onOpenChange={setReceiptOpen}
        data={receiptData}
        title="Đã ra hóa đơn"
      />
    </div>
  );
}
