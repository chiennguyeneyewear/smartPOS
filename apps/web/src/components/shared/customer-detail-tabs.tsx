import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { ColumnDef } from "@tanstack/react-table";
import { customerSchema, type CustomerInput } from "@smartpos/shared";
import type { InvoiceListItem } from "@/features/sales/api";
import { useInvoices } from "@/features/sales/hooks";
import { useCustomer, useUpdateCustomer } from "@/features/customers/hooks";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { DataTable } from "@/components/shared/data-table";
import { CustomerForm } from "@/components/shared/customer-form";
import { formatCurrency, formatDateTime } from "@/lib/utils";
import { amountStillOwed } from "@/lib/invoice-owed";
import { useAuthStore } from "@/stores/auth-store";
import { useIsMobile } from "@/hooks/use-is-mobile";

const historyColumns: ColumnDef<InvoiceListItem, any>[] = [
  { accessorKey: "code", header: "Mã hóa đơn" },
  {
    id: "createdAt",
    header: "Thời gian",
    cell: ({ row }) => formatDateTime(row.original.createdAt),
  },
  { accessorKey: "createdByName", header: "Người bán" },
  {
    id: "totalAmount",
    header: "Tổng cộng",
    cell: ({ row }) => <span className="font-medium">{formatCurrency(row.original.totalAmount)}</span>,
  },
  {
    id: "status",
    header: "Trạng thái",
    cell: ({ row }) =>
      row.original.status === "CANCELLED" ? (
        <span className="rounded-full bg-destructive/10 px-2 py-0.5 text-xs font-medium text-destructive">
          Đã hủy
        </span>
      ) : (
        <span className="rounded-full bg-success/10 px-2 py-0.5 text-xs font-medium text-success">
          Hoàn thành
        </span>
      ),
  },
];

// Bấm vào 1 lần mua trong lịch sử để xem cụ thể đã mua sản phẩm nào, ai bán/tư vấn từng sản phẩm đó và
// ai đo mắt cho lần đó — cần khi khách quay lại cần bảo hành mà không nhớ mã hóa đơn.
function PurchaseHistoryDetail({ invoice }: { invoice: InvoiceListItem }) {
  const isMobile = useIsMobile();
  return (
    <div className="space-y-2 text-sm">
      {invoice.fitterName && (
        <p className="text-muted-foreground">
          Người đo mắt: <span className="font-medium text-foreground">{invoice.fitterName}</span>
        </p>
      )}
      {isMobile && (
        <ul className="divide-y rounded-lg border">
          {invoice.items.map((item, i) => (
            <li key={i} className="p-2.5">
              <p className="font-medium leading-snug">{item.product.name}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                SL {item.quantity} · {formatCurrency(item.lineTotal)}
                {item.sellerName && ` · Bán: ${item.sellerName}`}
              </p>
            </li>
          ))}
        </ul>
      )}
      <div className="overflow-x-auto rounded-md border bg-background max-md:hidden">
        <table className="w-full min-w-[480px]">
          <thead className="bg-muted/50">
            <tr className="text-left text-xs font-semibold text-muted-foreground">
              <th className="p-2">Sản phẩm</th>
              <th className="p-2 text-right">SL</th>
              <th className="p-2 text-right">Thành tiền</th>
              <th className="p-2">Người bán</th>
            </tr>
          </thead>
          <tbody>
            {invoice.items.map((item, i) => (
              <tr key={i} className="border-t">
                <td className="p-2">{item.product.name}</td>
                <td className="p-2 text-right tabular-nums">{item.quantity}</td>
                <td className="p-2 text-right tabular-nums">{formatCurrency(item.lineTotal)}</td>
                <td className="p-2 text-muted-foreground">{item.sellerName ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function CustomerInfoForm({ customerId, onSaved }: { customerId: string; onSaved?: () => void }) {
  const { data: customer } = useCustomer(customerId);
  const updateCustomer = useUpdateCustomer();

  const form = useForm<CustomerInput>({ resolver: zodResolver(customerSchema) });

  useEffect(() => {
    if (!customer) return;
    form.reset({
      name: customer.name,
      name2: customer.name2,
      phone: customer.phone ?? "",
      phone2: customer.phone2,
      address: customer.address,
      province: customer.province,
      ward: customer.ward,
      groupName: customer.groupName,
      birthday: customer.birthday ? customer.birthday.slice(0, 10) : null,
      gender: customer.gender,
      email: customer.email,
      facebook: customer.facebook,
      note: customer.note,
      avatarUrl: customer.avatarUrl,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customer?.id]);

  if (!customer) return null;

  function onSubmit() {
    form.handleSubmit((values) => {
      updateCustomer.mutate({ id: customerId, input: values }, { onSuccess: () => onSaved?.() });
    })();
  }

  return (
    <CustomerForm
      form={form}
      code={customer.code}
      onSubmit={onSubmit}
      onCancel={() => form.reset()}
      submitting={updateCustomer.isPending}
    />
  );
}

export function CustomerDetailTabs({ customerId, onSaved }: { customerId: string; onSaved?: () => void }) {
  const { data: invoices, isLoading: invoicesLoading } = useInvoices({ customerId });
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const isAdmin = useAuthStore((s) => s.user?.role === "admin");
  const bought = (invoices ?? []).filter((inv) => inv.status === "COMPLETED");
  const boughtTotal = bought.reduce((sum, inv) => sum + inv.totalAmount, 0);
  const owed = bought.filter((inv) => inv.paymentStatus === "PARTIAL").reduce((sum, inv) => sum + amountStillOwed(inv), 0);

  return (
    <Tabs defaultValue="info">
      <TabsList>
        <TabsTrigger value="info">Thông tin</TabsTrigger>
        <TabsTrigger value="history">Lịch sử mua hàng</TabsTrigger>
      </TabsList>

      <TabsContent value="info" className="pt-2">
        <CustomerInfoForm customerId={customerId} onSaved={onSaved} />
      </TabsContent>

      <TabsContent value="history">
        <div className="pt-2">
          {bought.length > 0 && (
            <p className="mb-2 flex flex-wrap items-baseline gap-x-3 text-sm text-muted-foreground">
              <span>
                {bought.length} hóa đơn{!isAdmin && " bạn lập"} ·{" "}
                <span className="font-medium tabular-nums text-foreground">{formatCurrency(boughtTotal)}</span>
              </span>
              {owed > 0 && (
                <span className="font-medium text-amber-800">
                  Còn thu <span className="tabular-nums">{formatCurrency(owed)}</span>
                </span>
              )}
            </p>
          )}
          <DataTable
            columns={historyColumns}
            data={invoices ?? []}
            isLoading={invoicesLoading}
            emptyMessage="Khách hàng chưa có hóa đơn nào"
            renderCard={(inv) => (
              <div>
                <div className="flex items-baseline justify-between gap-3">
                  <p className="font-medium">{formatDateTime(inv.createdAt)}</p>
                  <p className="font-semibold tabular-nums">{formatCurrency(inv.totalAmount)}</p>
                </div>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {inv.code} · {inv.createdByName}
                  {inv.status === "CANCELLED" && <span className="font-medium text-destructive"> · Đã hủy</span>}
                </p>
              </div>
            )}
            onRowClick={(inv) => setExpandedId((prev) => (prev === inv.id ? null : inv.id))}
            isRowSelected={(inv) => inv.id === expandedId}
            renderExpandedRow={(inv) => <PurchaseHistoryDetail invoice={inv} />}
          />
        </div>
      </TabsContent>
    </Tabs>
  );
}
