// Ý tưởng "Màu riêng cho mỗi cơ sở": cùng một màu ở quầy, danh sách đơn và Tổng quan.
import { useBranches } from "@/features/branches/hooks";
import { cn } from "@/lib/utils";
import { useIdea } from "./ideas";

// Cùng thứ tự với bảng màu ở Tổng quan (xếp cơ sở theo tên).
const COLORS = ["#2563d9", "#eb6834", "#1baf7a", "#eda100", "#4a3aa7", "#e87ba4"];

export function BranchMark({ branchId, prefix, className }: { branchId?: string | null; prefix?: string; className?: string }) {
  const on = useIdea("coso");
  const { data } = useBranches();
  if (!on || !data || !branchId) return null;
  const sorted = [...data].sort((a, b) => a.name.localeCompare(b.name, "vi"));
  const position = sorted.findIndex((b) => b.id === branchId);
  if (position < 0) return null;
  const branch = sorted[position]!;
  // Nhân viên chỉ tải được cơ sở của mình, nên lấy màu theo số trong tên (CS2 luôn một màu), không theo thứ tự.
  const number = Number(/(\d+)\D*$/.exec(branch.name)?.[1]);
  const index = number > 0 ? number - 1 : position;
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap", className)}>
      <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: COLORS[index % COLORS.length] }} />
      {prefix}
      {branch.name}
    </span>
  );
}
