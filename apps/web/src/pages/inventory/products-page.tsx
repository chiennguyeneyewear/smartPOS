import { Fragment, useEffect, useState } from "react";
import { ChartNoAxesCombined, ChevronLeft, ChevronRight, Glasses, Pencil, Plus, Trash2, Upload } from "lucide-react";
import { PERMISSIONS, type ProductSummary } from "@smartpos/shared";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useIsMobile } from "@/hooks/use-is-mobile";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth-store";
import { useCategories, useDeleteProduct, useProducts } from "@/features/products/hooks";
import { ProductArt } from "@/demo/product-art";
import { useIdea } from "@/demo/ideas";
import { ProductFormDialog, ProductPhoto } from "./product-form-dialog";
import { ProductImportDialog } from "./product-import-dialog";
import { CategoryFilter } from "./category-filter";
import { ProductSearchBox } from "./product-search-box";
import { ProductAnalysisDialog } from "./product-analysis-dialog";

function formatNumber(value: number): string {
  return value.toLocaleString("vi-VN");
}

export function ProductsPage() {
  const isMobile = useIsMobile();
  const drawn = useIdea("tranh");
  const activeBranchId = useAuthStore((s) => s.activeBranchId);
  // Cashiers (CS1/CS2/CS3) only browse and create: no cost price, stock value, edit, delete or import.
  const canManage = useAuthStore((s) => s.user?.permissions.includes(PERMISSIONS.PRODUCTS_MANAGE) ?? false);
  const columnCount = canManage ? 7 : 5;
  const [search, setSearch] = useState("");
  const [note, setNote] = useState("");
  const [categoryIds, setCategoryIds] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const pageSize = 50;
  const [open, setOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [analysisProduct, setAnalysisProduct] = useState<ProductSummary | null>(null);
  const [editingProduct, setEditingProduct] = useState<ProductSummary | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ ids: string[]; label: string } | null>(null);
  const { data, isLoading } = useProducts({
    search,
    note: note || undefined,
    categoryId: categoryIds.length > 0 ? categoryIds.join(",") : undefined,
    branchId: activeBranchId ?? undefined,
    page,
    pageSize,
  });
  const { data: categories } = useCategories();
  const deleteProduct = useDeleteProduct();

  useEffect(() => {
    setPage(1);
  }, [search, note, categoryIds]);

  const products = data?.data ?? [];
  const total = data?.meta?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const totalStockValue = data?.meta?.totalStockValue ?? 0;
  const allSelected = products.length > 0 && products.every((p) => selectedIds.has(p.id));
  const isEditing = !!editingProduct;

  function toggleAll() {
    setSelectedIds(allSelected ? new Set() : new Set(products.map((p) => p.id)));
  }

  function toggleOne(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleExpanded(id: string) {
    setExpandedId((prev) => (prev === id ? null : id));
  }

  function openCreateDialog() {
    setEditingProduct(null);
    setOpen(true);
  }

  function openEditDialog(p: ProductSummary) {
    setEditingProduct(p);
    setOpen(true);
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    await Promise.all(deleteTarget.ids.map((id) => deleteProduct.mutateAsync(id)));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      deleteTarget.ids.forEach((id) => next.delete(id));
      return next;
    });
    if (deleteTarget.ids.includes(expandedId ?? "")) setExpandedId(null);
    setDeleteTarget(null);
  }

  function renderDetail(p: ProductSummary) {
    const category = categories?.find((c) => c.id === p.categoryId);
    return (
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="grid flex-1 grid-cols-2 gap-x-8 gap-y-2 text-sm max-md:basis-full sm:grid-cols-4">
          <div>
            <p className="text-xs text-muted-foreground">Mã hàng</p>
            <p className="font-medium">{p.sku}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Định mức tồn</p>
            <p className="font-medium">
              {p.reorderThreshold != null || p.maxStock != null
                ? `${p.reorderThreshold != null ? formatNumber(p.reorderThreshold) : "0"} - ${p.maxStock != null ? formatNumber(p.maxStock) : "không giới hạn"}`
                : "Chưa đặt"}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Nhóm hàng</p>
            <p className="font-medium">{category?.name ?? "Chưa phân loại"}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Đơn vị tính</p>
            <p className="font-medium">{p.unit.name}</p>
          </div>
          {canManage && (
            <div>
              <p className="text-xs text-muted-foreground">Giá vốn</p>
              <p className="font-medium">{formatNumber(p.costPrice)}</p>
            </div>
          )}
          <div>
            <p className="text-xs text-muted-foreground">Giá bán</p>
            <p className="font-medium">{formatNumber(p.sellPrice)}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Tồn kho</p>
            <p className="font-medium">
              {typeof p.stockQuantity === "number" ? formatNumber(p.stockQuantity) : "—"}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Trạng thái</p>
            <p className="font-medium">
              {p.isActive ? (p.sellDirectly ? "Đang bán" : "Không bán trực tiếp") : "Ngừng bán"}
            </p>
          </div>
          {p.images.length > 0 && (
            <div className="col-span-full flex gap-2">
              {p.images.map((img) => (
                <div key={img.id} className="h-16 w-16 overflow-hidden rounded-md border">
                  <ProductPhoto id={img.id} />
                </div>
              ))}
            </div>
          )}
          <div className="col-span-full">
            <button
              type="button"
              onClick={() => setAnalysisProduct(p)}
              className="flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
            >
              <ChartNoAxesCombined className="h-4 w-4" /> Xem phân tích
            </button>
          </div>
          {p.description && (
            <div className="col-span-full">
              <p className="text-xs text-muted-foreground">Ghi chú</p>
              <p className="whitespace-pre-wrap">{p.description}</p>
            </div>
          )}
        </div>
        {canManage && (
          <div className="flex shrink-0 items-center gap-2 max-md:w-full max-md:[&>button]:flex-1">
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5"
              onClick={() => openEditDialog(p)}
            >
              <Pencil className="h-3.5 w-3.5" /> Chỉnh sửa
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5 border-destructive text-destructive hover:bg-destructive/5"
              onClick={() => setDeleteTarget({ ids: [p.id], label: p.name })}
            >
              <Trash2 className="h-3.5 w-3.5" /> Xóa
            </Button>
          </div>
        )}
      </div>
    );
  }

  const addButton = (
    <Button onClick={openCreateDialog} className="shrink-0 gap-1.5 px-3">
      <Plus className="h-4 w-4" />
      {isMobile ? "Thêm" : "Thêm hàng"}
    </Button>
  );

  return (
    <div>
      <PageHeader title="Hàng hóa" description="Quản lý danh mục sản phẩm" />

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
        <ProductSearchBox
          search={search}
          note={note}
          onSearchChange={setSearch}
          onApply={(s, n) => {
            setSearch(s);
            setNote(n);
          }}
        />
        {isMobile && addButton}
        <div className="flex w-full items-center justify-between gap-2 md:w-auto">
          <CategoryFilter categories={categories ?? []} value={categoryIds} onApply={setCategoryIds} />
          {isMobile && canManage && !isLoading && (
            <p className="text-right text-xs leading-tight text-muted-foreground">
              Giá trị tồn kho
              <span className="block text-sm font-semibold tabular-nums text-foreground">
                {formatNumber(totalStockValue)}
              </span>
            </p>
          )}
        </div>
        </div>

        <div className="flex items-center gap-2 max-md:hidden">
          {canManage && selectedIds.size > 0 && (
            <Button
              variant="outline"
              className="gap-1.5 border-destructive text-destructive hover:bg-destructive/5"
              onClick={() =>
                setDeleteTarget({ ids: Array.from(selectedIds), label: `${selectedIds.size} sản phẩm đã chọn` })
              }
            >
              <Trash2 className="h-4 w-4" />
              Xóa ({selectedIds.size})
            </Button>
          )}
          {canManage && (
            <Button
              variant="outline"
              className="gap-1.5"
              onClick={() => setImportOpen(true)}
            >
              <Upload className="h-4 w-4" />
              Nhập Excel
            </Button>
          )}
          {addButton}
        </div>
      </div>

      {isMobile ? (
        <ul className="space-y-2">
          {isLoading && <li className="p-6 text-center text-sm text-muted-foreground">Đang tải dữ liệu...</li>}
          {!isLoading && products.length === 0 && (
            <li className="rounded-xl border bg-card p-6 text-center text-sm text-muted-foreground">Chưa có sản phẩm</li>
          )}
          {!isLoading &&
            products.map((p) => {
              const isExpanded = expandedId === p.id;
              const stock = p.stockQuantity;
              return (
                <li key={p.id} className={cn("rounded-xl border bg-card", isExpanded && "border-primary")}>
                  <button type="button" onClick={() => toggleExpanded(p.id)} className="flex w-full gap-3 p-3 text-left">
                    <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted text-muted-foreground">
                      {p.images.length > 0 ? (
                        <ProductPhoto id={p.images[0]!.id} />
                      ) : drawn ? (
                        <ProductArt name={p.name} className="h-full w-full p-1" />
                      ) : (
                        <Glasses className="h-6 w-6" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium leading-snug">{p.name}</span>
                      <span className="mt-0.5 block text-xs text-muted-foreground">{p.sku}</span>
                      <span className="mt-1 flex items-baseline justify-between gap-2">
                        <span className="font-semibold tabular-nums">{formatNumber(p.sellPrice)}</span>
                        {typeof stock === "number" && (
                          <span
                            className={cn(
                              "text-xs tabular-nums text-muted-foreground",
                              stock <= 0 && "font-medium text-destructive",
                            )}
                          >
                            {stock <= 0 ? `Hết hàng (${formatNumber(stock)})` : `Còn ${formatNumber(stock)}`}
                          </span>
                        )}
                      </span>
                    </span>
                  </button>
                  {isExpanded && <div className="border-t p-3">{renderDetail(p)}</div>}
                </li>
              );
            })}
        </ul>
      ) : (
      <div className="overflow-auto rounded-lg border bg-card">
        <table className="w-full text-sm">
          <thead className="bg-muted/50">
            <tr>
              {canManage && (
                <th className="w-10 p-3">
                  <input type="checkbox" checked={allSelected} onChange={toggleAll} />
                </th>
              )}
              <th className="whitespace-nowrap p-3 text-left text-sm font-semibold text-muted-foreground">
                Mã hàng
              </th>
              <th className="whitespace-nowrap p-3 text-left text-sm font-semibold text-muted-foreground">
                Tên hàng
              </th>
              <th className="whitespace-nowrap p-3 text-left text-sm font-semibold text-muted-foreground">
                Nhóm hàng
              </th>
              <th className="whitespace-nowrap p-3 text-right text-sm font-semibold text-muted-foreground">
                Giá bán
              </th>
              {canManage && (
                <th className="whitespace-nowrap p-3 text-right text-sm font-semibold text-muted-foreground">
                  Giá vốn
                </th>
              )}
              <th className="whitespace-nowrap p-3 text-right text-sm font-semibold text-muted-foreground">
                Tồn kho
              </th>
            </tr>
          </thead>
          <tbody>
            {canManage && !isLoading && products.length > 0 && (
              <tr className="border-t bg-muted/20">
                <td colSpan={columnCount} className="whitespace-nowrap p-3 text-right font-semibold">
                  <span className="mr-2 font-normal text-muted-foreground">Giá trị tồn kho (giá vốn)</span>
                  {formatNumber(totalStockValue)}
                </td>
              </tr>
            )}
            {isLoading && (
              <tr>
                <td colSpan={columnCount} className="p-6 text-center text-sm text-muted-foreground">
                  Đang tải dữ liệu...
                </td>
              </tr>
            )}
            {!isLoading && products.length === 0 && (
              <tr>
                <td colSpan={columnCount} className="p-6 text-center text-sm text-muted-foreground">
                  Chưa có sản phẩm
                </td>
              </tr>
            )}
            {!isLoading &&
              products.map((p: ProductSummary) => {
                const isExpanded = expandedId === p.id;
                const category = categories?.find((c) => c.id === p.categoryId);
                return (
                  <Fragment key={p.id}>
                    <tr
                      onClick={() => toggleExpanded(p.id)}
                      className={
                        isExpanded
                          ? "cursor-pointer border-l-[3px] border-l-primary border-t bg-primary/10 hover:bg-primary/10"
                          : "cursor-pointer border-t hover:bg-accent"
                      }
                    >
                      {canManage && (
                        <td className="p-3" onClick={(e) => e.stopPropagation()}>
                          <input type="checkbox" checked={selectedIds.has(p.id)} onChange={() => toggleOne(p.id)} />
                        </td>
                      )}
                      <td className="whitespace-nowrap p-3">{p.sku}</td>
                      <td className="min-w-[220px] p-3 font-medium">
                        {drawn ? (
                          <span className="flex items-center gap-3">
                            {p.images.length === 0 && (
                              <ProductArt name={p.name} category={category?.name} className="-my-1.5 h-9 w-12 shrink-0 rounded-md p-0.5" />
                            )}
                            {p.name}
                          </span>
                        ) : (
                          p.name
                        )}
                      </td>
                      <td className="whitespace-nowrap p-3">{category?.name ?? "Chưa phân loại"}</td>
                      <td className="whitespace-nowrap p-3 text-right">{formatNumber(p.sellPrice)}</td>
                      {canManage && <td className="whitespace-nowrap p-3 text-right">{formatNumber(p.costPrice)}</td>}
                      <td className="whitespace-nowrap p-3 text-right">
                        {typeof p.stockQuantity === "number" ? formatNumber(p.stockQuantity) : "—"}
                      </td>
                    </tr>
                    {isExpanded && (
                      <tr className="border-l-[3px] border-l-primary bg-primary/5">
                        <td colSpan={columnCount} className="p-4">
                          {renderDetail(p)}
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
          </tbody>
        </table>
      </div>
      )}

      {!isLoading && total > 0 && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
          <span>
            {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)} / {formatNumber(total)} sản phẩm
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              className="gap-1"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft className="h-4 w-4" /> Trước
            </Button>
            <span>
              Trang {page}/{totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              className="gap-1"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Sau <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      <ProductAnalysisDialog product={analysisProduct} onClose={() => setAnalysisProduct(null)} />

      <ProductFormDialog
        open={open}
        onOpenChange={setOpen}
        product={editingProduct}
        activeBranchId={activeBranchId}
      />

      <Dialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Xóa sản phẩm</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Bạn có chắc chắn muốn xóa <span className="font-medium text-foreground">{deleteTarget?.label}</span>?
            Hành động này không thể hoàn tác.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              Hủy
            </Button>
            <Button variant="destructive" onClick={confirmDelete} disabled={deleteProduct.isPending}>
              {deleteProduct.isPending ? "Đang xóa..." : "Xóa"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ProductImportDialog open={importOpen} onOpenChange={setImportOpen} />
    </div>
  );
}
