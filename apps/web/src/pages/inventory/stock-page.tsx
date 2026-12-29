import { useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { Search } from "lucide-react";
import { PERMISSIONS } from "@smartpos/shared";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable } from "@/components/shared/data-table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { formatCurrency, cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth-store";
import { useStock } from "@/features/inventory/hooks";
import type { StockRow } from "@/features/inventory/api";

const valueColumn: ColumnDef<StockRow, any> = {
  id: "value",
  header: () => <p className="text-right">Giá trị tồn</p>,
  cell: ({ row }) => (
    <p className="text-right tabular-nums">{formatCurrency(row.original.quantity * row.original.product.costPrice)}</p>
  ),
};

const baseColumns: ColumnDef<StockRow, any>[] = [
  {
    id: "sku",
    accessorFn: (row) => row.product.sku,
    header: "Mã hàng",
    cell: ({ row }) => <span className="text-muted-foreground">{row.original.product.sku}</span>,
  },
  { accessorFn: (row) => row.product.name, header: "Tên sản phẩm" },
  { accessorFn: (row) => row.product.unit.name, header: "ĐVT" },
  {
    accessorKey: "quantity",
    header: () => <p className="text-right">Tồn kho</p>,
    // chỉ hàng sắp hết mới được tô đỏ
    cell: ({ row }) => {
      const { quantity, product } = row.original;
      const isLow = product.reorderThreshold !== null && quantity < product.reorderThreshold;
      return <p className={cn("text-right tabular-nums", isLow && "font-semibold text-destructive")}>{quantity}</p>;
    },
  },
];

const columnsWithValue = [...baseColumns, valueColumn];

export function StockPage() {
  const [search, setSearch] = useState("");
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const activeBranchId = useAuthStore((s) => s.activeBranchId);
  const canSeeCost = useAuthStore((s) => s.user?.permissions.includes(PERMISSIONS.PRODUCTS_MANAGE) ?? false);
  const { data, isLoading } = useStock({ branchId: activeBranchId ?? "", search, lowStock: lowStockOnly });

  return (
    <div>
      <PageHeader title="Tồn kho" />
      <div className="mb-3 flex items-center gap-2">
        <div className="relative max-w-sm flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Tìm sản phẩm..." className="pl-8" />
        </div>
        <Button
          variant={lowStockOnly ? "default" : "outline"}
          size="sm"
          className={cn(lowStockOnly && "bg-destructive hover:bg-destructive/90")}
          onClick={() => setLowStockOnly((v) => !v)}
        >
          Sắp hết hàng
        </Button>
      </div>
      <DataTable
        columns={canSeeCost ? columnsWithValue : baseColumns}
        data={data ?? []}
        isLoading={isLoading}
        emptyMessage="Không có dữ liệu tồn kho"
        renderCard={({ quantity, product }) => {
          const isLow = product.reorderThreshold !== null && quantity < product.reorderThreshold;
          return (
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-base font-medium leading-snug">{product.name}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{product.sku}</p>
              </div>
              <p className={cn("shrink-0 text-base font-semibold tabular-nums", isLow && "text-destructive")}>
                {quantity} <span className="text-xs font-normal text-muted-foreground">{product.unit.name}</span>
              </p>
            </div>
          );
        }}
      />
    </div>
  );
}
