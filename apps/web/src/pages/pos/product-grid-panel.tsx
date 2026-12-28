import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Glasses, Plus } from "lucide-react";
import type { ProductSummary } from "@smartpos/shared";
import { useCategories, useProducts } from "@/features/products/hooks";
import { usePosStore, type PosTab } from "@/stores/pos-store";
import { formatCurrency, cn } from "@/lib/utils";
import { ProductArt } from "@/demo/product-art";
import { useIdea } from "@/demo/ideas";

const PAGE_SIZE = 18;

// Always-populated quick-pick catalog, ordered by all-time units sold — every branch/seller combined
// (CS1+CS2+CS3) — so the best sellers surface first without anyone maintaining it by hand. Matches the
// right-hand panel of the real in-store POS; product lookup itself happens via the global search bar in
// the top toolbar instead of a search box in this panel.
// layout "grid" is the computer/tablet tile wall, "list" is the phone version with full product names.
export function ProductPicker({
  tab,
  layout,
  categoryId,
  onCategoryChange,
}: {
  tab: PosTab;
  layout: "grid" | "list";
  categoryId: string | null;
  onCategoryChange: (id: string | null) => void;
}) {
  const [page, setPage] = useState(1);
  const drawn = useIdea("tranh");
  useEffect(() => setPage(1), [categoryId]);
  const { data: categories } = useCategories();
  const addItem = usePosStore((s) => s.addItem);

  const { data, isLoading, isError, refetch, isFetching } = useProducts({
    page,
    pageSize: PAGE_SIZE,
    sellable: true,
    sort: "bestseller",
    categoryId: categoryId ?? undefined,
  });
  const totalPages = data ? Math.max(1, Math.ceil(data.meta.total / PAGE_SIZE)) : 1;
  const inCart = (productId: string) =>
    tab.items.reduce((sum, line) => (line.productId === productId ? sum + line.quantity : sum), 0);

  const pager = totalPages > 1 && (
    <div className="flex shrink-0 items-center justify-center gap-3 p-2 text-[13px] text-muted-foreground">
      <button
        type="button"
        aria-label="Trang trước"
        onClick={() => setPage((p) => Math.max(1, p - 1))}
        disabled={page <= 1}
        className={cn("flex h-8 w-8 items-center justify-center rounded-md border bg-card hover:bg-accent touch:h-11 touch:w-16", page <= 1 && "opacity-30")}
      >
        <ChevronLeft className="h-4 w-4" />
      </button>
      <span className="tabular-nums">
        Trang {page}/{totalPages}
      </span>
      <button
        type="button"
        aria-label="Trang sau"
        onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
        disabled={page >= totalPages}
        className={cn("flex h-8 w-8 items-center justify-center rounded-md border bg-card hover:bg-accent touch:h-11 touch:w-16", page >= totalPages && "opacity-30")}
      >
        <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  );

  const status = (
    <>
      {isLoading && <p className="p-4 text-sm text-muted-foreground">Đang tải sản phẩm...</p>}
      {isError && !data && (
        <div className="flex flex-col items-start gap-2 p-4 text-sm">
          <p className="text-destructive">Không tải được sản phẩm — máy chủ đang khởi động hoặc không phản hồi.</p>
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            className="rounded-md border px-3 py-1.5 font-medium hover:border-primary disabled:opacity-50"
          >
            {isFetching ? "Đang thử lại..." : "Thử lại"}
          </button>
        </div>
      )}
      {!isLoading && data?.data.length === 0 && <p className="p-4 text-sm text-muted-foreground">Chưa có sản phẩm nào.</p>}
    </>
  );

  // Biggest groups first; a single group would filter nothing.
  const groups = (categories ?? [])
    .filter((c) => (c.productCount ?? 0) > 0)
    .sort((a, b) => (b.productCount ?? 0) - (a.productCount ?? 0));
  const chips = groups.length > 1 && (
    <div
      className="pos-chips flex shrink-0 gap-1.5 overflow-x-auto border-b bg-card p-2 scrollbar-none"
      // a mouse wheel moves the row sideways, there is no scrollbar to drag
      onWheel={(e) => (e.currentTarget.scrollLeft += e.deltaY)}
    >
      {[{ id: null, name: "Tất cả" }, ...groups].map((group) => (
        <button
          type="button"
          key={group.id ?? "all"}
          aria-pressed={categoryId === group.id}
          onClick={() => onCategoryChange(group.id)}
          className={cn(
            "h-8 shrink-0 whitespace-nowrap rounded-full border px-3 text-[13px] font-medium transition-colors touch:h-10",
            categoryId === group.id ? "border-primary bg-primary/10 text-primary" : "text-muted-foreground hover:bg-accent",
          )}
        >
          {group.name}
        </button>
      ))}
    </div>
  );

  if (layout === "list") {
    return (
      <>
        {chips}
        <div key={`${categoryId}-${page}`} className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-muted/50">
          {status}
          <ul className="divide-y bg-card">
            {data?.data.map((product) => (
              <li key={product.id}>
                <ProductRow product={product} quantity={inCart(product.id)} onAdd={() => addItem(product)} />
              </li>
            ))}
          </ul>
          {pager}
        </div>
      </>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {chips}
      {/* the scrollbar's room is always kept: otherwise it appears after the first sale line, a column drops
          and the tiles move under the cashier's finger */}
      <div className="min-h-0 flex-1 overflow-auto bg-muted/50 p-2 [scrollbar-gutter:stable]">
        {status}
        <div className="grid grid-cols-[repeat(auto-fill,minmax(116px,1fr))] gap-2">
          {data?.data.map((product) => {
            const quantity = inCart(product.id);
            return (
              <button
                type="button"
                key={product.id}
                onClick={() => addItem(product)}
                className={cn(
                  "relative flex min-h-[104px] flex-col rounded-lg border bg-card p-2.5 text-left transition-colors hover:border-primary active:bg-accent",
                  quantity > 0 && "border-primary",
                )}
              >
                {product.imageUrl ? (
                  <span className="mb-2 block aspect-[4/3] w-full overflow-hidden rounded-md bg-muted">
                    <img src={product.imageUrl} alt="" className="h-full w-full object-cover" />
                  </span>
                ) : (
                  drawn && <ProductArt name={product.name} className="mb-2 h-12 w-full shrink-0 rounded-md py-1" />
                )}
                <span className={cn("line-clamp-3 text-[13px] font-medium leading-snug", quantity > 0 && "pr-5")}>
                  {product.name}
                </span>
                <span className="mt-auto pt-2 text-sm font-semibold tabular-nums text-primary">
                  {formatCurrency(product.sellPrice)}
                </span>
                {quantity > 0 && (
                  <span className="absolute right-1.5 top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-xs font-semibold text-primary-foreground">
                    {quantity}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
      {pager && <div className="border-t">{pager}</div>}
    </div>
  );
}

function ProductRow({ product, quantity, onAdd }: { product: ProductSummary; quantity: number; onAdd: () => void }) {
  const drawn = useIdea("tranh");
  return (
    <button type="button" onClick={onAdd} className="flex min-h-16 w-full items-center gap-3 px-3 py-2.5 text-left active:bg-accent">
      <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted">
        {product.imageUrl ? (
          <img src={product.imageUrl} alt="" className="h-full w-full object-cover" />
        ) : drawn ? (
          <ProductArt name={product.name} className="h-full w-full p-1" />
        ) : (
          <Glasses className="h-6 w-6 text-muted-foreground/60" strokeWidth={1.5} />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium leading-snug">{product.name}</span>
        <span className="mt-0.5 block text-sm font-semibold tabular-nums text-primary">{formatCurrency(product.sellPrice)}</span>
      </span>
      <span
        className={cn(
          "flex h-9 min-w-9 shrink-0 items-center justify-center rounded-full px-2 text-sm font-semibold tabular-nums",
          quantity > 0 ? "bg-primary text-primary-foreground" : "border text-primary",
        )}
      >
        {quantity > 0 ? quantity : <Plus className="h-4 w-4" />}
      </span>
    </button>
  );
}
