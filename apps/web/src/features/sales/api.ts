import type {
  CheckoutInvoiceInput,
  ConfirmPaymentInput,
  InvoiceSummary,
  PaymentMethod,
  SaveInvoiceInput,
  TransferAccount,
} from "@smartpos/shared";
import { apiClient } from "@/lib/api-client";

export async function createDraftInvoice(input: SaveInvoiceInput): Promise<InvoiceSummary> {
  const { data } = await apiClient.post<InvoiceSummary>("/sales/invoices", input);
  return data;
}

export async function updateDraftInvoice(id: string, input: SaveInvoiceInput): Promise<InvoiceSummary> {
  const { data } = await apiClient.patch<InvoiceSummary>(`/sales/invoices/${id}`, input);
  return data;
}

export async function checkoutInvoice(id: string, input: CheckoutInvoiceInput): Promise<InvoiceSummary> {
  const { data } = await apiClient.post<InvoiceSummary>(`/sales/invoices/${id}/checkout`, input);
  return data;
}

export async function confirmInvoicePayment(id: string, input: ConfirmPaymentInput): Promise<InvoiceSummary> {
  const { data } = await apiClient.post<InvoiceSummary>(`/sales/invoices/${id}/confirm-payment`, input);
  return data;
}

export async function addInvoicePayment(id: string, input: ConfirmPaymentInput): Promise<InvoiceSummary> {
  const { data } = await apiClient.post<InvoiceSummary>(`/sales/invoices/${id}/add-payment`, input);
  return data;
}

export interface DayPayment {
  id: string;
  paidAt: string;
  invoiceCode: string;
  customerName: string;
  method: PaymentMethod;
  amount: number;
  reference: string | null;
  // bank transfers only: personal (CN) or business (HKD) account
  transferAccount?: TransferAccount | null;
  kind: "Bán hàng" | "Cọc" | "Thu nốt";
  remainingAfter: number;
  firstPaidAt: string;
  sellerName: string;
}

export interface DayPayments {
  date: string;
  salesTotal: number;
  payments: DayPayment[];
  pending: { invoiceCode: string; customerName: string; amount: number }[];
}

export async function fetchPaymentsOnDay(params: { date: string; sellerId?: string }): Promise<DayPayments> {
  const { data } = await apiClient.get<DayPayments>("/sales/payments", { params });
  return data;
}

// One line on the back of the thu-chi sheet: a partly paid ("sau cọc") invoice still owing a balance.
export interface OpenBalanceLine {
  invoiceCode: string;
  // the branch ("cơ sở") that sold it: every branch writes only its own orders
  branchId: string;
  branchName: string;
  customerName: string;
  customerPhone: string;
  // what the customer still had to pay on that day's sheet
  amount: number;
  // day (YYYY-MM-DD) the customer bought
  boughtOn: string;
  // the balance was paid on this very day: crossed out here, gone from the next day's sheet
  struck: boolean;
}

export async function fetchOpenBalances(params: { date: string; branchIds?: string }): Promise<{ date: string; lines: OpenBalanceLine[] }> {
  const { data } = await apiClient.get<{ date: string; lines: OpenBalanceLine[] }>("/sales/open-balances", { params });
  return data;
}

export async function voidInvoice(id: string): Promise<InvoiceSummary> {
  const { data } = await apiClient.post<InvoiceSummary>(`/sales/invoices/${id}/void`);
  return data;
}

export interface InvoiceListItem extends Omit<InvoiceSummary, "items"> {
  items: {
    id: string;
    productId: string;
    quantity: number;
    unitPrice: number;
    discount: number;
    lineTotal: number;
    product: { name: string; sku: string };
    sellerId: string | null;
    sellerName: string | null;
  }[];
  payments: {
    method: PaymentMethod;
    amount: number;
    reference?: string | null;
    transferAccount?: TransferAccount | null;
    createdAt?: string;
  }[];
  paymentLogs: {
    id: string;
    username: string;
    action: string;
    before: { paymentStatus?: string; payments?: { method: PaymentMethod; amount: number; transferAccount?: TransferAccount | null }[] };
    after: { paymentStatus?: string; payments?: { method: PaymentMethod; amount: number; transferAccount?: TransferAccount | null }[] };
    createdAt: string;
  }[];
  preorder: { code: string; depositMethod: PaymentMethod | null } | null;
  createdById: string;
  createdByName: string;
  customer: { code: string; name: string; phone: string | null; note: string | null } | null;
}

export async function fetchInvoices(params: {
  branchId?: string;
  status?: string;
  customerId?: string;
  createdById?: string;
  paymentStatus?: string;
  from?: string;
  to?: string;
}): Promise<InvoiceListItem[]> {
  const { data } = await apiClient.get<{ data: InvoiceListItem[] }>("/sales/invoices", { params });
  return data.data;
}

// True totals of every completed invoice in the filter (the list above only holds the newest `listLimit`).
export interface InvoicesSummary {
  count: number;
  total: number;
  byMethod: Record<string, number>;
  listLimit: number;
}

export async function fetchInvoicesSummary(params: {
  branchId?: string;
  createdById?: string;
  from?: string;
  to?: string;
}): Promise<InvoicesSummary> {
  const { data } = await apiClient.get<{ data: Omit<InvoicesSummary, "listLimit">; listLimit: number }>(
    "/sales/invoices/summary",
    { params },
  );
  return { ...data.data, listLimit: data.listLimit };
}

export async function voidInvoices(ids: string[]): Promise<void> {
  await apiClient.post("/sales/invoices/void-bulk", { ids });
}
