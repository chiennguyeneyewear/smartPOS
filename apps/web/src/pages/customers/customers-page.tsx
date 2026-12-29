import { useEffect, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, MessageCircle, Phone, Plus, Search, Trash2, Upload } from "lucide-react";
import type { CustomerSummary } from "@smartpos/shared";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable } from "@/components/shared/data-table";
import { CustomerFormDialog } from "@/components/shared/customer-form-dialog";
import { CustomerDetailTabs } from "@/components/shared/customer-detail-tabs";
import { CustomerImportDialog } from "./customer-import-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn, formatCurrency } from "@/lib/utils";
import { useIsMobile } from "@/hooks/use-is-mobile";
import { useCustomerList, useDeleteCustomer } from "@/features/customers/hooks";

type SortDir = "asc" | "desc";

// Column title that sorts the whole list (all pages, not just the 50 shown) when clicked: first click ascending
// (A to Z, small to large), second click descending.
function SortHeader({
  label,
  field,
  sortBy,
  sortDir,
  onSort,
}: {
  label: string;
  field: string;
  sortBy: string;
  sortDir: SortDir;
  onSort: (field: string) => void;
}) {
  const active = sortBy === field;
  const Icon = !active ? ArrowUpDown : sortDir === "asc" ? ArrowUp : ArrowDown;
  return (
    <button
      type="button"
      onClick={() => onSort(field)}
      className="group inline-flex items-center gap-1.5 font-medium hover:text-foreground"
      title="Bấm để sắp xếp"
    >
      {label}
      {/* mũi tên chỉ hiện ở cột đang sắp, cột khác hiện khi rê chuột */}
      <Icon className={active ? "h-3.5 w-3.5 text-primary" : "h-3.5 w-3.5 opacity-0 group-hover:opacity-60"} />
    </button>
  );
}

function formatNumber(value: number): string {
  return value.toLocaleString("vi-VN");
}

// Phones have no column headers to tap, so the two orders people actually use are chips.
const MOBILE_SORTS: { label: string; field: string; dir: SortDir }[] = [
  { label: "Tên A–Z", field: "name", dir: "asc" },
  { label: "Nợ nhiều nhất", field: "debtBalance", dir: "desc" },
];

function CustomerCard({ customer }: { customer: CustomerSummary }) {
  return (
    <div className="flex items-center gap-3">
      <div className="min-w-0 flex-1">
        <p className="text-base font-medium leading-snug">{customer.name}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {[customer.phone, customer.code, customer.groupName].filter(Boolean).join(" · ")}
        </p>
        {customer.debtBalance > 0 && (
          <span className="mt-1.5 inline-block rounded-full bg-destructive/10 px-2 py-0.5 text-xs font-medium text-destructive">
            Nợ {formatCurrency(customer.debtBalance)}
          </span>
        )}
      </div>
      {/* Zalo opens a chat from a mobile number (10 digits starting with 0) */}
      {customer.phone && /^0\d{9}$/.test(customer.phone.replace(/\D/g, "")) && (
        <a
          href={`https://zalo.me/${customer.phone.replace(/\D/g, "")}`}
          target="_blank"
          rel="noreferrer"
          onClick={(e) => e.stopPropagation()}
          aria-label={`Nhắn Zalo cho ${customer.name}`}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border text-primary"
        >
          <MessageCircle className="h-4 w-4" />
        </a>
      )}
      {customer.phone && (
        <a
          href={`tel:${customer.phone}`}
          onClick={(e) => e.stopPropagation()}
          aria-label={`Gọi ${customer.name}`}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border text-primary"
        >
          <Phone className="h-4 w-4" />
        </a>
      )}
    </div>
  );
}

export function CustomersPage() {
  const isMobile = useIsMobile();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 50;
  const [open, setOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set());
  const [deleteTarget, setDeleteTarget] = useState<{ ids: string[]; label: string } | null>(null);
  const [sortBy, setSortBy] = useState("name");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const { data, isLoading } = useCustomerList(search, page, pageSize, { sortBy, sortDir });
  const deleteCustomer = useDeleteCustomer();

  useEffect(() => {
    setPage(1);
  }, [search, sortBy, sortDir]);

  function handleSort(field: string) {
    if (field === sortBy) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortBy(field);
      setSortDir("asc");
    }
  }

  function toggleOne(customer: CustomerSummary) {
    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (next.has(customer.id)) next.delete(customer.id);
      else next.add(customer.id);
      return next;
    });
  }

  function toggleAll() {
    setCheckedIds(allChecked ? new Set() : new Set(customers.map((c) => c.id)));
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    await Promise.all(deleteTarget.ids.map((id) => deleteCustomer.mutateAsync(id)));
    setCheckedIds((prev) => {
      const next = new Set(prev);
      deleteTarget.ids.forEach((id) => next.delete(id));
      return next;
    });
    if (deleteTarget.ids.includes(selectedCustomerId ?? "")) setSelectedCustomerId(null);
    setDeleteTarget(null);
  }

  const head = (label: string, field: string) => (
    <SortHeader label={label} field={field} sortBy={sortBy} sortDir={sortDir} onSort={handleSort} />
  );
  const customers = data?.data ?? [];
  // cột nào không ai có dữ liệu thì không chiếm chỗ
  const hasAddress = customers.some((c) => !!c.address);
  const hasGroup = customers.some((c) => !!c.groupName);
  const columns: ColumnDef<CustomerSummary, any>[] = [
    {
      accessorKey: "code",
      header: () => head("Mã khách hàng", "code"),
      cell: ({ row }) => <span className="text-muted-foreground">{row.original.code}</span>,
    },
    {
      accessorKey: "name",
      header: () => head("Tên khách hàng", "name"),
      cell: ({ row }) => <span className="font-medium">{row.original.name}</span>,
    },
    { accessorKey: "phone", header: () => head("Điện thoại", "phone") },
    ...(hasAddress ? [{ accessorKey: "address", header: () => head("Địa chỉ", "address") }] : []),
    ...(hasGroup ? [{ accessorKey: "groupName", header: () => head("Nhóm", "groupName") }] : []),
    {
      accessorKey: "debtBalance",
      header: () => <div className="text-right">{head("Công nợ", "debtBalance")}</div>,
      cell: ({ getValue }) => {
        const value = getValue() as number;
        return (
          <p className={cn("text-right tabular-nums", value > 0 ? "font-semibold text-destructive" : "text-muted-foreground")}>
            {value > 0 ? formatCurrency(value) : "—"}
          </p>
        );
      },
    },
  ];

  const total = data?.meta?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const allChecked = customers.length > 0 && customers.every((c) => checkedIds.has(c.id));

  return (
    <div className="space-y-4">
      <PageHeader
        title="Khách hàng"
        actions={
          isMobile ? undefined : <div className="flex items-center gap-2">
            {checkedIds.size > 0 && (
              <Button
                variant="outline"
                className="gap-1.5 border-destructive text-destructive hover:bg-destructive/5"
                onClick={() =>
                  setDeleteTarget({ ids: Array.from(checkedIds), label: `${checkedIds.size} khách hàng đã chọn` })
                }
              >
                <Trash2 className="h-4 w-4" />
                Xóa ({checkedIds.size})
              </Button>
            )}
            <Button variant="outline" onClick={() => setImportOpen(true)} className="gap-1.5">
              <Upload className="h-4 w-4" /> Nhập Excel
            </Button>
            <Button onClick={() => setOpen(true)} className="gap-1.5">
              <Plus className="h-4 w-4" /> Thêm khách hàng
            </Button>
          </div>
        }
      />
      <div className="flex gap-2">
        <div className="relative flex-1 md:max-w-sm">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tên hoặc số điện thoại"
            className="bg-card pl-8"
          />
        </div>
        {isMobile && (
          <Button onClick={() => setOpen(true)} className="shrink-0 gap-1.5 px-3">
            <Plus className="h-4 w-4" /> Thêm
          </Button>
        )}
      </div>
      {isMobile && (
        <div className="flex gap-2">
          {MOBILE_SORTS.map((s) => (
            <button
              key={s.field}
              type="button"
              onClick={() => {
                setSortBy(s.field);
                setSortDir(s.dir);
              }}
              className={cn(
                "h-10 rounded-full border bg-card px-4 text-sm",
                sortBy === s.field && "border-primary bg-primary font-medium text-primary-foreground",
              )}
            >
              {s.label}
            </button>
          ))}
        </div>
      )}
      <DataTable
        columns={columns}
        data={customers}
        isLoading={isLoading}
        emptyMessage="Chưa có khách hàng"
        onRowClick={(row) => setSelectedCustomerId(row.id === selectedCustomerId ? null : row.id)}
        isRowSelected={(row) => row.id === selectedCustomerId}
        renderCard={(row) => <CustomerCard customer={row} />}
        renderExpandedRow={(row) => (
          <>
            <CustomerDetailTabs customerId={row.id} />
            {/* Phones have no checkboxes, so deleting lives at the bottom of the open customer. */}
            {isMobile && (
              <Button
                variant="ghost"
                size="sm"
                className="mt-2 gap-1.5 px-0 text-destructive hover:text-destructive"
                onClick={() => setDeleteTarget({ ids: [row.id], label: row.name })}
              >
                <Trash2 className="h-4 w-4" /> Xóa khách hàng này
              </Button>
            )}
          </>
        )}
        selection={
          isMobile
            ? undefined
            : {
                isChecked: (row) => checkedIds.has(row.id),
                onToggle: toggleOne,
                allChecked,
                onToggleAll: toggleAll,
              }
        }
      />

      {!isLoading && total > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
          <span>
            {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)} / {formatNumber(total)} khách hàng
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

      <CustomerFormDialog open={open} onOpenChange={setOpen} />
      <CustomerImportDialog open={importOpen} onOpenChange={setImportOpen} />

      <Dialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Xóa khách hàng</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Bạn có chắc chắn muốn xóa <span className="font-medium text-foreground">{deleteTarget?.label}</span>?
            Hành động này không thể hoàn tác.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              Hủy
            </Button>
            <Button variant="destructive" onClick={confirmDelete} disabled={deleteCustomer.isPending}>
              {deleteCustomer.isPending ? "Đang xóa..." : "Xóa"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
