import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { hasValidCustomerNoteForDate, TASK_STATUS } from "@smartpos/shared";
import { useInvoices } from "@/features/sales/hooks";
import { useTasks } from "@/features/tasks/hooks";
import { cn } from "@/lib/utils";

function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

function endOfToday() {
  const d = new Date();
  d.setHours(23, 59, 59, 999);
  return d;
}

// The two things the till reminds staff about. `compact` is the one-line version for phones.
export function PosReminders({ compact }: { compact?: boolean }) {
  const navigate = useNavigate();

  // How many of today's own completed invoices are missing a proper customer note ("Tên nhân viên - Tên
  // cơ sở - ngày/tháng/năm...", ≥ 50 ký tự, ghi đúng ngày hôm nay) — a stale note from the customer's last
  // visit, or one that's too short, doesn't count. Non-admin accounts only ever see their own invoices
  // here (enforced server-side), matching who's responsible for writing that note.
  const { data: todayInvoices } = useInvoices({ status: "COMPLETED", from: startOfToday().toISOString(), to: endOfToday().toISOString() });
  const missingNoteCount = useMemo(
    () => (todayInvoices ?? []).filter((inv) => inv.customer && !hasValidCustomerNoteForDate(inv.customer.note, new Date())).length,
    [todayInvoices],
  );

  // Chưa hoàn thành công việc được giao cho chi nhánh này (admin thấy tất cả chi nhánh, tài khoản CS1/
  // CS2/CS3 chỉ thấy của chi nhánh mình — lọc sẵn ở server, xem apps/api/tasks.routes.ts).
  const { data: pendingTasks } = useTasks({ status: TASK_STATUS.PENDING });
  const pendingTaskCount = pendingTasks?.length ?? 0;

  const reminders = [
    missingNoteCount > 0 && {
      key: "note",
      short: `${missingNoteCount} đơn thiếu ghi chú`,
      long: `${missingNoteCount} hóa đơn hôm nay chưa ghi chú thông tin khách hàng`,
      to: "/orders?missingNote=1",
    },
    pendingTaskCount > 0 && {
      key: "task",
      short: `${pendingTaskCount} việc chưa xong`,
      long: `${pendingTaskCount} công việc chưa hoàn thành`,
      to: "/tasks",
    },
  ].filter((r): r is Exclude<typeof r, false> => !!r);

  if (reminders.length === 0) return null;

  return (
    <div className={cn("shrink-0", compact ? "scrollbar-none flex gap-2 overflow-x-auto border-b bg-card px-3 py-2" : "divide-y divide-amber-200 border-t")}>
      {reminders.map((r) => (
        <button
          key={r.key}
          type="button"
          onClick={() => navigate(r.to)}
          className={cn(
            "flex items-center gap-2 bg-amber-50 text-amber-900",
            compact
              ? "h-9 shrink-0 rounded-full pl-3.5 pr-2 text-[13px] font-medium"
              : "w-full justify-between px-4 py-2.5 text-left text-sm hover:bg-amber-100",
          )}
        >
          {compact ? r.short : r.long}
          <span className="flex shrink-0 items-center gap-1 font-medium">
            {!compact && "Xem"}
            <ChevronRight className="h-4 w-4" />
          </span>
        </button>
      ))}
    </div>
  );
}
