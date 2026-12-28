// Tìm nhanh: một ô tìm cả khách, hàng và trang. Khách gọi hỏi đơn, hỏi giá thì tra ngay tại chỗ.
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useHotkeys } from "react-hotkeys-hook";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { CornerDownLeft, Search, User } from "lucide-react";
import { MENU_ITEMS, type CustomerSummary, type ProductSummary } from "@smartpos/shared";
import { NAV_ITEMS } from "@/components/layout/nav-items";
import { CustomerDetailDialog } from "@/components/shared/customer-detail-dialog";
import { useCustomerSearch } from "@/features/customers/hooks";
import { useQuery } from "@tanstack/react-query";
import { useProducts } from "@/features/products/hooks";
import { fetchProducts } from "@/features/products/api";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useAuthStore } from "@/stores/auth-store";
import { usePosStore } from "@/stores/pos-store";
import { toast } from "@/stores/toast-store";
import { cn, formatCurrency } from "@/lib/utils";
import { useQuickSearchStore } from "@/stores/quick-search-store";
import { ProductArt } from "./product-art";

const plain = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d");

// Máy chủ tìm phân biệt dấu. Để "gong titan" vẫn ra, tải sẵn tối đa 500 món bán chạy rồi lọc trên máy.
async function sellableCatalog() {
  const all: ProductSummary[] = [];
  for (let page = 1; page <= 5; page++) {
    const res = await fetchProducts({ page, pageSize: 100, sellable: true, sort: "bestseller" });
    all.push(...res.data);
    if (all.length >= res.meta.total) break;
  }
  return all;
}

type Result =
  | { kind: "page"; id: string; to: string; label: string; icon: (typeof NAV_ITEMS)[number]["icon"] }
  | { kind: "customer"; id: string; customer: CustomerSummary }
  | { kind: "product"; id: string; product: ProductSummary };

export function QuickSearch() {
  const open = useQuickSearchStore((s) => s.open);
  const setOpen = useQuickSearchStore((s) => s.setOpen);
  const menu = useAuthStore((s) => s.user?.menuAccess);
  const [customerId, setCustomerId] = useState<string | null>(null);

  useHotkeys(
    "mod+k",
    (e) => {
      e.preventDefault();
      setOpen(!useQuickSearchStore.getState().open);
    },
    { enableOnFormTags: true, enabled: !!menu },
  );

  if (!menu) return null;

  return (
    <>
      <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-[70] bg-black/50 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
          <DialogPrimitive.Content
            aria-describedby={undefined}
            className="fixed inset-x-2 top-[calc(env(safe-area-inset-top)+0.5rem)] z-[70] flex max-h-[75dvh] flex-col overflow-hidden rounded-2xl border bg-popover text-popover-foreground shadow-2xl duration-150 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-top-2 sm:inset-x-0 sm:top-[12dvh] sm:mx-auto sm:w-full sm:max-w-xl"
          >
            <DialogPrimitive.Title className="sr-only">Tìm nhanh</DialogPrimitive.Title>
            <SearchBody
              menu={menu}
              onCustomer={(id) => {
                setOpen(false);
                setCustomerId(id);
              }}
              onDone={() => setOpen(false)}
            />
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
      <CustomerDetailDialog customerId={customerId} onOpenChange={(o) => !o && setCustomerId(null)} />
    </>
  );
}

export function QuickSearchButton({ className }: { className?: string }) {
  const setOpen = useQuickSearchStore((s) => s.setOpen);
  return (
    <button
      type="button"
      onClick={() => setOpen(true)}
      aria-label="Tìm nhanh"
      title="Tìm nhanh (Ctrl K)"
      className={cn(
        "flex h-9 shrink-0 items-center justify-center gap-2 rounded-md px-2 text-sm font-medium transition-colors hover:bg-accent touch:h-11 touch:min-w-11",
        className,
      )}
    >
      <Search className="h-5 w-5" strokeWidth={1.75} />
      <kbd className="hidden rounded border border-current/30 px-1.5 font-sans text-[11px] opacity-70 xl:inline touch:hidden">
        Ctrl K
      </kbd>
    </button>
  );
}

function SearchBody({
  menu,
  onCustomer,
  onDone,
}: {
  menu: string[];
  onCustomer: (id: string) => void;
  onDone: () => void;
}) {
  const [text, setText] = useState("");
  const [active, setActive] = useState(0);
  const query = useDebouncedValue(text.trim(), 220);
  const navigate = useNavigate();
  const addItem = usePosStore((s) => s.addItem);
  const canSell = menu.includes(MENU_ITEMS.POS);
  const seeCustomers = menu.includes(MENU_ITEMS.CUSTOMERS);
  const long = query.length >= 2;

  const customers = useCustomerSearch(seeCustomers && long ? query : "");
  const products = useProducts({ search: query, page: 1, pageSize: 6, sellable: true }, { enabled: long });
  const catalog = useQuery({ queryKey: ["products", "quick-search-catalog"], queryFn: sellableCatalog, staleTime: 5 * 60_000 });

  const results = useMemo<Result[]>(() => {
    const q = plain(text.trim());
    const pages: Result[] = NAV_ITEMS.filter((i) => menu.includes(i.menuKey) && plain(i.label).includes(q)).map((i) => ({
      kind: "page",
      id: i.to,
      to: i.to,
      label: i.label,
      icon: i.icon,
    }));
    if (!long) return pages;
    const words = plain(query).split(/\s+/);
    const local = (catalog.data ?? []).filter((p) => words.every((w) => plain(`${p.name} ${p.sku}`).includes(w)));
    const found = new Map([...local, ...(products.data?.data ?? [])].map((p) => [p.id, p]));
    return [
      ...(customers.data ?? []).slice(0, 6).map((c): Result => ({ kind: "customer", id: c.id, customer: c })),
      ...[...found.values()].slice(0, 6).map((p): Result => ({ kind: "product", id: p.id, product: p })),
      ...pages,
    ];
  }, [text, menu, long, query, customers.data, products.data, catalog.data]);

  useEffect(() => setActive(0), [query]);
  useEffect(() => {
    document.getElementById(`quick-result-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  function choose(r: Result) {
    if (r.kind === "page") {
      navigate(r.to);
      onDone();
    } else if (r.kind === "customer") {
      onCustomer(r.customer.id);
    } else if (canSell) {
      addItem(r.product);
      navigate("/pos");
      toast({ title: "Đã thêm vào hóa đơn", description: r.product.name, variant: "success" });
      onDone();
    } else {
      navigate("/inventory/products");
      onDone();
    }
  }

  const searching = long && (customers.isFetching || products.isFetching || catalog.isLoading);
  const titles = { customer: "Khách hàng", product: canSell ? "Hàng hóa, chọn để thêm vào hóa đơn" : "Hàng hóa", page: "Trang" };

  return (
    <>
      <div className="flex items-center gap-2 border-b px-3">
        <Search className="h-5 w-5 shrink-0 text-muted-foreground" />
        <input
          autoFocus
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActive((i) => Math.min(results.length - 1, i + 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((i) => Math.max(0, i - 1));
            } else if (e.key === "Enter" && results[active]) {
              e.preventDefault();
              choose(results[active]!);
            }
          }}
          aria-label="Tìm khách, hàng hoặc trang"
          placeholder="Số điện thoại, tên khách, tên hàng"
          className="h-14 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
        />
        <button type="button" onClick={onDone} className="shrink-0 rounded-md px-2 py-1 text-[13px] text-muted-foreground hover:bg-accent">
          Đóng
        </button>
      </div>
      <ul className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2">
        {results.map((r, i) => (
          <li key={`${r.kind}-${r.id}`}>
            {results[i - 1]?.kind !== r.kind && (
              <p className="px-2 pb-1 pt-2 text-xs text-muted-foreground">{titles[r.kind]}</p>
            )}
            <button
              type="button"
              id={`quick-result-${i}`}
              onMouseMove={() => setActive(i)}
              onClick={() => choose(r)}
              className={cn("flex min-h-11 w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left", i === active && "bg-accent")}
            >
              {r.kind === "page" && (
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted">
                  <r.icon className="h-[18px] w-[18px] text-muted-foreground" strokeWidth={1.75} />
                </span>
              )}
              {r.kind === "customer" && (
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted">
                  <User className="h-[18px] w-[18px] text-muted-foreground" strokeWidth={1.75} />
                </span>
              )}
              {r.kind === "product" && <ProductArt name={r.product.name} className="h-9 w-9 shrink-0 rounded-lg p-0.5" />}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">
                  {r.kind === "page" ? r.label : r.kind === "customer" ? r.customer.name : r.product.name}
                </span>
                {r.kind === "customer" && (
                  <span className="block truncate text-xs tabular-nums text-muted-foreground">
                    {[r.customer.code, r.customer.phone].filter(Boolean).join(" · ")}
                  </span>
                )}
                {r.kind === "product" && <span className="block text-xs text-muted-foreground">{r.product.sku}</span>}
              </span>
              {r.kind === "product" && (
                <span className="shrink-0 text-sm font-semibold tabular-nums">{formatCurrency(r.product.sellPrice)}</span>
              )}
              {i === active && <CornerDownLeft className="h-4 w-4 shrink-0 text-muted-foreground touch:hidden" />}
            </button>
          </li>
        ))}
        {results.length === 0 && (
          <li className="px-2 py-8 text-center text-sm text-muted-foreground">
            {searching ? "Đang tìm…" : `Không thấy "${text.trim()}". Tên khách cần gõ có dấu`}
          </li>
        )}
      </ul>
    </>
  );
}
