import { forwardRef, useImperativeHandle, useRef, useState } from "react";
import { Glasses, Plus, Search, X } from "lucide-react";
import { PERMISSIONS, ROLES } from "@smartpos/shared";
import { ProductFormDialog } from "@/pages/inventory/product-form-dialog";
import { useProducts } from "@/features/products/hooks";
import { usePosStore } from "@/stores/pos-store";
import { useAuthStore } from "@/stores/auth-store";
import { useSearchDropdown } from "@/hooks/use-search-dropdown";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { formatCurrency, cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";

// The global "type a code, hit Enter" quick-add bar in the POS top toolbar —
// mirrors scanning a barcode at the register: type, see matches, add, keep typing.
export const ProductQuickSearch = forwardRef<HTMLInputElement, { className?: string }>(function ProductQuickSearch(
  { className },
  forwardedRef,
) {
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  // Same rule as the API: managers/admin/warehouse and cashiers may create products.
  const canCreate = useAuthStore(
    (s) => !!s.user && (s.user.permissions.includes(PERMISSIONS.PRODUCTS_MANAGE) || s.user.role === ROLES.CASHIER),
  );
  const debouncedSearch = useDebouncedValue(search, 250);
  const { open, openNow, closeSoon } = useSearchDropdown();
  const addItem = usePosStore((s) => s.addItem);
  const activeBranchId = useAuthStore((s) => s.activeBranchId);
  const inputRef = useRef<HTMLInputElement>(null);
  useImperativeHandle(forwardedRef, () => inputRef.current!);

  const hasSearch = debouncedSearch.trim().length > 0;
  const { data } = useProducts(
    { search: debouncedSearch, branchId: activeBranchId ?? undefined, sellable: true, page: 1, pageSize: 50 },
    { enabled: hasSearch },
  );
  const results = data?.data ?? [];

  function handleAdd(productId: string) {
    const product = results.find((p) => p.id === productId);
    if (!product) return;
    addItem(product);
    setSearch("");
    // On a phone the keyboard would cover the cart bar, so put it away; a computer keeps typing.
    if (window.matchMedia("(pointer: coarse)").matches) inputRef.current?.blur();
    else inputRef.current?.focus();
  }

  return (
    <div className={cn("relative flex items-center gap-2", className)}>
      <div className="relative flex-1">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          ref={inputRef}
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            openNow();
          }}
          onFocus={openNow}
          onBlur={() => closeSoon()}
          onKeyDown={(e) => {
            if (e.key === "Enter" && results.length === 1) {
              e.preventDefault();
              handleAdd(results[0]!.id);
            }
          }}
          placeholder="Tìm hàng hóa"
          className="h-9 bg-white pl-8 pr-10 text-foreground"
          enterKeyHint="done"
        />
        {!search && (
          <kbd className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded border px-1.5 font-sans text-[11px] font-medium text-muted-foreground max-md:hidden touch:hidden">
            F3
          </kbd>
        )}
        {search && (
          <button
            type="button"
            aria-label="Xóa chữ đang tìm"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setSearch("")}
            className="absolute right-0 top-0 flex h-full w-10 items-center justify-center text-muted-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {open && hasSearch && (
        <div className="absolute left-0 top-full z-30 mt-1 max-h-[50dvh] w-full min-w-[320px] max-w-[calc(100vw-1rem)] overflow-auto rounded-md border bg-popover shadow-lg">
          {results.length === 0 ? (
            <div className="px-3 py-2">
              <p className="text-xs text-muted-foreground">Không tìm thấy sản phẩm phù hợp.</p>
              {canCreate && (
                <button
                  onMouseDown={(e) => {
                    e.preventDefault();
                    setCreateOpen(true);
                  }}
                  className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-md border border-primary px-3 py-1.5 text-sm font-medium text-primary hover:bg-primary/5"
                >
                  <Plus className="h-4 w-4" /> Thêm sản phẩm
                </button>
              )}
            </div>
          ) : (
            results.map((product) => (
              <button
                key={product.id}
                onMouseDown={() => handleAdd(product.id)}
                className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-accent touch:py-3"
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded bg-muted">
                  {product.imageUrl ? (
                    <img src={product.imageUrl} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <Glasses className="h-4 w-4 text-muted-foreground" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-medium leading-snug">{product.name}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {product.sku}
                    {typeof product.stockQuantity === "number" && (
                      <span className={product.stockQuantity > 0 ? "" : "text-destructive"}>
                        {" "}
                        · Tồn: {product.stockQuantity}
                      </span>
                    )}
                  </p>
                </div>
                <span className="shrink-0 text-xs font-medium text-primary">{formatCurrency(product.sellPrice)}</span>
              </button>
            ))
          )}
        </div>
      )}

      <ProductFormDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        product={null}
        activeBranchId={activeBranchId}
        defaultName={search.trim()}
      />
    </div>
  );
});
