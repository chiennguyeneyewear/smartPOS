import { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { Paperclip, Pencil, Plus, Trash2, Users } from "lucide-react";
import {
  EMPLOYEE_KIND,
  TASK_STATUS,
  employeeSchema,
  taskBranchSchema,
  taskSchema,
  type EmployeeKind,
  type EmployeeSummary,
  type TaskStatus,
  type TaskSummary,
} from "@smartpos/shared";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable } from "@/components/shared/data-table";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { DatePicker } from "@/components/shared/date-picker";
import { PERIOD_PRESET_OPTIONS, getPeriodRange, type PeriodPreset } from "@/lib/period-presets";
import { cn, formatDateTime } from "@/lib/utils";
import { useIsMobile } from "@/hooks/use-is-mobile";
import { Countdown } from "./countdown";
import { AttachmentGallery, AttachmentPicker } from "./attachments";
import { deleteAttachment, uploadAttachment } from "@/features/tasks/api";
import { toast } from "@/stores/toast-store";
import {
  useCreateEmployee,
  useCreateTaskBranch,
  useCreateTask,
  useDeleteEmployee,
  useDeleteTaskBranch,
  useDeleteTask,
  useEmployees,
  useTaskBranches,
  useTasks,
  useUpdateTask,
} from "@/features/tasks/hooks";

const toDateInput = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const STATUS_LABELS: Record<TaskStatus, string> = {
  PENDING: "Chưa hoàn thành",
  DONE: "Đã hoàn thành",
};

const STATUS_TRIGGER_CLASS: Record<TaskStatus, string> = {
  PENDING: "border-amber-300 bg-amber-50 text-amber-700",
  DONE: "border-success/40 bg-success/10 text-success",
};

// The deadline is entered as a date plus a 24-hour "HH:mm" text field: the browser's own time picker
// follows the OS locale and shows 12-hour AM/PM, which can't be forced to 24h.
const pad2 = (n: number) => String(n).padStart(2, "0");

function toLocalDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function toLocalTime(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

// "1730" -> "17:30" as the user types.
function maskTime(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 4);
  return digits.length > 2 ? `${digits.slice(0, 2)}:${digits.slice(2)}` : digits;
}

function sortedBranches<T extends { name: string }>(branches: T[] | undefined): T[] {
  return [...(branches ?? [])].sort((a, b) => a.name.localeCompare(b.name, "vi", { numeric: true }));
}

type ManagerTarget = EmployeeKind | "BRANCH";

const KIND_TEXT: Record<
  EmployeeKind,
  { manageTitle: string; addLabel: string; placeholder: string; deleteTitle: string; noun: string }
> = {
  ASSIGNER: {
    manageTitle: "Quản lý người giao việc",
    addLabel: "Thêm người giao việc",
    placeholder: "Tên người giao việc",
    deleteTitle: "Xóa người giao việc",
    noun: "người giao việc",
  },
  ASSIGNEE: {
    manageTitle: "Quản lý nhân viên nhận việc",
    addLabel: "Thêm nhân viên",
    placeholder: "Tên nhân viên",
    deleteTitle: "Xóa nhân viên",
    noun: "nhân viên",
  },
};

// The list for a picker, plus the person already on the task if they have since been removed.
function withCurrentPerson(
  list: EmployeeSummary[],
  current: { id: string; name: string; kind: EmployeeKind } | null,
): EmployeeSummary[] {
  if (!current || list.some((e) => e.id === current.id)) return list;
  return [...list, { id: current.id, name: `${current.name} (đã xóa)`, kind: current.kind }];
}

function EmployeeSelect({
  value,
  onChange,
  employees,
  placeholder,
}: {
  value: string;
  onChange: (id: string) => void;
  employees: EmployeeSummary[];
  placeholder: string;
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {employees.map((e) => (
          <SelectItem key={e.id} value={e.id}>
            {e.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function ManageLink({ onClick, children }: { onClick: () => void; children: string }) {
  return (
    <button type="button" onClick={onClick} className="whitespace-nowrap text-xs font-medium text-primary hover:underline">
      {children}
    </button>
  );
}

interface ListText {
  manageTitle: string;
  addLabel: string;
  placeholder: string;
  deleteTitle: string;
  noun: string;
}

const BRANCH_TEXT: ListText = {
  manageTitle: "Quản lý chi nhánh",
  addLabel: "Thêm chi nhánh",
  placeholder: "Tên chi nhánh",
  deleteTitle: "Xóa chi nhánh",
  noun: "chi nhánh",
};

type NameCheck = { ok: true; name: string } | { ok: false; error: string };

// Add / remove entries of a simple name list; removal always asks for confirmation first.
function NameListDialog({
  open,
  onOpenChange,
  text,
  items,
  checkName,
  onAdd,
  adding,
  onDelete,
  deleting,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  text: ListText;
  items: { id: string; name: string }[] | undefined;
  checkName: (name: string) => NameCheck;
  onAdd: (name: string, done: () => void) => void;
  adding: boolean;
  onDelete: (id: string, done: () => void) => void;
  deleting: boolean;
}) {
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<{ id: string; name: string } | null>(null);

  useEffect(() => {
    if (open) {
      setName("");
      setError(null);
    }
  }, [open]);

  function add() {
    const result = checkName(name);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError(null);
    onAdd(result.name, () => setName(""));
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{text.manageTitle}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>{text.addLabel}</Label>
              <div className="flex gap-2">
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && add()}
                  placeholder={text.placeholder}
                />
                <Button onClick={add} disabled={adding} className="shrink-0 gap-1.5">
                  <Plus className="h-4 w-4" /> Thêm
                </Button>
              </div>
              {error && <p className="text-sm text-destructive">{error}</p>}
            </div>
            <div className="max-h-72 divide-y overflow-y-auto rounded-md border">
              {items?.length ? (
                items.map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
                    <span>{item.name}</span>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-destructive hover:text-destructive"
                      onClick={() => setToDelete(item)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))
              ) : (
                <p className="p-4 text-center text-sm text-muted-foreground">Chưa có {text.noun} nào</p>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{text.deleteTitle}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Bạn có chắc muốn xóa {text.noun} <span className="font-medium text-foreground">{toDelete?.name}</span>{" "}
            khỏi danh sách? Các công việc đã gắn với mục này vẫn được giữ lại.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setToDelete(null)}>
              Hủy
            </Button>
            <Button
              variant="destructive"
              disabled={deleting}
              onClick={() => toDelete && onDelete(toDelete.id, () => setToDelete(null))}
            >
              {deleting ? "Đang xóa..." : "Xóa"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function EmployeeManagerDialog({
  kind,
  open,
  onOpenChange,
}: {
  kind: EmployeeKind;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { data: employees } = useEmployees(kind);
  const createEmployee = useCreateEmployee();
  const deleteEmployee = useDeleteEmployee();
  return (
    <NameListDialog
      open={open}
      onOpenChange={onOpenChange}
      text={KIND_TEXT[kind]}
      items={employees}
      checkName={(name) => {
        const parsed = employeeSchema.safeParse({ name, kind });
        return parsed.success
          ? { ok: true, name: parsed.data.name }
          : { ok: false, error: parsed.error.issues[0]?.message ?? "Tên không hợp lệ" };
      }}
      onAdd={(name, done) => createEmployee.mutate({ name, kind }, { onSuccess: done })}
      adding={createEmployee.isPending}
      onDelete={(id, done) => deleteEmployee.mutate(id, { onSuccess: done })}
      deleting={deleteEmployee.isPending}
    />
  );
}

function BranchManagerDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { data: branches } = useTaskBranches();
  const createBranch = useCreateTaskBranch();
  const deleteBranch = useDeleteTaskBranch();
  return (
    <NameListDialog
      open={open}
      onOpenChange={onOpenChange}
      text={BRANCH_TEXT}
      items={branches}
      checkName={(name) => {
        const parsed = taskBranchSchema.safeParse({ name });
        return parsed.success
          ? { ok: true, name: parsed.data.name }
          : { ok: false, error: parsed.error.issues[0]?.message ?? "Tên không hợp lệ" };
      }}
      onAdd={(name, done) => createBranch.mutate(name, { onSuccess: done })}
      adding={createBranch.isPending}
      onDelete={(id, done) => deleteBranch.mutate(id, { onSuccess: done })}
      deleting={deleteBranch.isPending}
    />
  );
}

function TaskFormDialog({
  open,
  onOpenChange,
  task,
  onManage,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  task: TaskSummary | null;
  onManage: (target: ManagerTarget) => void;
}) {
  const { data: assigners } = useEmployees(EMPLOYEE_KIND.ASSIGNER);
  const { data: assignees } = useEmployees(EMPLOYEE_KIND.ASSIGNEE);
  const { data: branches } = useTaskBranches();
  const createTask = useCreateTask();
  const updateTask = useUpdateTask();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [assignerId, setAssignerId] = useState("");
  const [assigneeId, setAssigneeId] = useState("");
  const [branchId, setBranchId] = useState("");
  const queryClient = useQueryClient();
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [removedIds, setRemovedIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  const [dueDate, setDueDate] = useState("");
  const [dueTime, setDueTime] = useState("");
  const [status, setStatus] = useState<TaskStatus>(TASK_STATUS.PENDING);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setTitle(task?.title ?? "");
    setDescription(task?.description ?? "");
    setAssignerId(task?.assignerId ?? "");
    setAssigneeId(task?.assigneeId ?? "");
    setBranchId(task?.branchId ?? "");
    setDueDate(toLocalDate(task?.dueAt));
    setPendingFiles([]);
    setRemovedIds([]);
    setSaving(false);
    setProgress(null);
    setDueTime(toLocalTime(task?.dueAt));
    setStatus(task?.status ?? TASK_STATUS.PENDING);
    setError(null);
  }, [open, task]);

  const assignerOptions = useMemo(
    () =>
      withCurrentPerson(
        assigners ?? [],
        task && { id: task.assignerId, name: task.assignerName, kind: EMPLOYEE_KIND.ASSIGNER },
      ),
    [assigners, task],
  );
  const assigneeOptions = useMemo(
    () =>
      withCurrentPerson(
        assignees ?? [],
        task && { id: task.assigneeId, name: task.assigneeName, kind: EMPLOYEE_KIND.ASSIGNEE },
      ),
    [assignees, task],
  );
  const pending = saving;
  const keptAttachments = (task?.attachments ?? []).filter((a) => !removedIds.includes(a.id));

  async function submit() {
    let dueAt: string | null = null;
    if (dueDate || dueTime) {
      if (!dueDate) {
        setError("Chọn ngày cho thời hạn hoàn thành");
        return;
      }
      const time = dueTime || "23:59";
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) {
        setError("Giờ không hợp lệ, nhập theo 24 giờ (VD: 17:30)");
        return;
      }
      dueAt = new Date(`${dueDate}T${time}`).toISOString();
    }
    const parsed = taskSchema.safeParse({
      title,
      description,
      assignerId,
      assigneeId,
      branchId,
      dueAt,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ");
      return;
    }
    setSaving(true);
    try {
      const saved = task
        ? await updateTask.mutateAsync({ id: task.id, input: { ...parsed.data, status } })
        : await createTask.mutateAsync(parsed.data);
      for (const id of removedIds) await deleteAttachment(id).catch(() => undefined);
      let failed = 0;
      for (const [i, file] of pendingFiles.entries()) {
        setProgress(`Đang tải lên ${i + 1}/${pendingFiles.length}...`);
        try {
          await uploadAttachment(saved.id, file);
        } catch {
          failed += 1;
        }
      }
      await queryClient.invalidateQueries({ queryKey: ["tasks"] });
      if (failed > 0) {
        toast({
          title: `Không tải lên được ${failed} tệp`,
          description: "Mở lại công việc bằng nút sửa để thêm lại.",
          variant: "destructive",
        });
      }
      onOpenChange(false);
    } catch {
      // create/update already showed its own error toast
    } finally {
      setSaving(false);
      setProgress(null);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{task ? "Sửa công việc" : "Giao công việc mới"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <div className="flex h-5 items-center justify-between">
              <Label className="whitespace-nowrap">Người giao việc</Label>
              <ManageLink onClick={() => onManage(EMPLOYEE_KIND.ASSIGNER)}>+ Thêm / xóa người giao việc</ManageLink>
            </div>
            <EmployeeSelect
              value={assignerId}
              onChange={setAssignerId}
              employees={assignerOptions}
              placeholder="Chọn người giao việc"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Tên công việc</Label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="VD: Kiểm kho gọng kính" />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <div className="flex h-5 items-center justify-between">
              <Label className="whitespace-nowrap">Chi nhánh</Label>
              <ManageLink onClick={() => onManage("BRANCH")}>+ Thêm / xóa chi nhánh</ManageLink>
            </div>
            <Select value={branchId} onValueChange={setBranchId}>
              <SelectTrigger>
                <SelectValue placeholder="Chọn chi nhánh" />
              </SelectTrigger>
              <SelectContent>
                {sortedBranches(branches).map((b) => (
                  <SelectItem key={b.id} value={b.id}>
                    {b.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <div className="flex h-5 items-center">
              <Label className="whitespace-nowrap">Thời hạn hoàn thành</Label>
            </div>
            <div className="flex gap-2">
              <Input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="min-w-0 flex-1"
              />
              <Input
                value={dueTime}
                onChange={(e) => setDueTime(maskTime(e.target.value))}
                inputMode="numeric"
                placeholder="HH:mm"
                maxLength={5}
                className="w-[100px] shrink-0 text-center"
              />
            </div>
          </div>
          </div>
          <div className="space-y-1.5">
            <Label>Nội dung chi tiết</Label>
            <Textarea
              rows={5}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Mô tả cụ thể việc cần làm..."
            />
            <AttachmentPicker
              existing={keptAttachments}
              pending={pendingFiles}
              onAddFiles={(files) => setPendingFiles((prev) => [...prev, ...files])}
              onRemoveExisting={(id) => setRemovedIds((prev) => [...prev, id])}
              onRemovePending={(i) => setPendingFiles((prev) => prev.filter((_, idx) => idx !== i))}
              disabled={saving}
            />
          </div>
          <div className="space-y-1.5">
            <div className="flex h-5 items-center justify-between">
              <Label className="whitespace-nowrap">Người nhận việc</Label>
              <ManageLink onClick={() => onManage(EMPLOYEE_KIND.ASSIGNEE)}>+ Thêm / xóa nhân viên</ManageLink>
            </div>
            <EmployeeSelect
              value={assigneeId}
              onChange={setAssigneeId}
              employees={assigneeOptions}
              placeholder="Chọn người nhận"
            />
          </div>
          {task && (
            <div className="space-y-1.5">
              <Label>Trạng thái</Label>
              <Select value={status} onValueChange={(v) => setStatus(v as TaskStatus)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.values(TASK_STATUS).map((st) => (
                    <SelectItem key={st} value={st}>
                      {STATUS_LABELS[st]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          {error && <p className="text-sm text-destructive">{error}</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Hủy
          </Button>
          <Button onClick={submit} disabled={pending}>
            {pending ? (progress ?? "Đang lưu...") : task ? "Lưu" : "Giao việc"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function TasksPage() {
  const isMobile = useIsMobile();
  const { data: employees } = useEmployees(EMPLOYEE_KIND.ASSIGNEE);
  const { data: branches } = useTaskBranches();
  const updateTask = useUpdateTask();
  const deleteTask = useDeleteTask();

  const [preset, setPreset] = useState<PeriodPreset>("all_time");
  const [statusFilter, setStatusFilter] = useState<"all" | TaskStatus>("all");
  const [assigneeFilter, setAssigneeFilter] = useState("all");
  const [branchFilter, setBranchFilter] = useState("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [manager, setManager] = useState<ManagerTarget | null>(null);
  const [editing, setEditing] = useState<TaskSummary | null>(null);
  const [deleting, setDeleting] = useState<TaskSummary | null>(null);

  const [customFrom, setCustomFrom] = useState(() => toDateInput(new Date()));
  const [customTo, setCustomTo] = useState(() => toDateInput(new Date()));
  const range = useMemo(() => getPeriodRange(preset, { from: customFrom, to: customTo }), [preset, customFrom, customTo]);
  const { data: tasks, isLoading } = useTasks({
    status: statusFilter === "all" ? undefined : statusFilter,
    assigneeId: assigneeFilter === "all" ? undefined : assigneeFilter,
    branchId: branchFilter === "all" ? undefined : branchFilter,
    from: preset === "all_time" ? undefined : range.from.toISOString(),
    to: preset === "all_time" ? undefined : range.to.toISOString(),
  });

  const list = tasks ?? [];
  const pendingCount = list.filter((t) => t.status === TASK_STATUS.PENDING).length;
  const doneCount = list.length - pendingCount;

  const renderStatus = (t: TaskSummary) => (
    <div onClick={(e) => e.stopPropagation()}>
      <Select
        value={t.status}
        disabled={updateTask.isPending}
        onValueChange={(v) => updateTask.mutate({ id: t.id, input: { status: v as TaskStatus } })}
      >
        <SelectTrigger className={cn("h-8 w-[165px] text-xs font-medium touch:h-10", STATUS_TRIGGER_CLASS[t.status])}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {Object.values(TASK_STATUS).map((s) => (
            <SelectItem key={s} value={s}>
              {STATUS_LABELS[s]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );

  const openEdit = (t: TaskSummary) => {
    setEditing(t);
    setFormOpen(true);
  };

  const columns: ColumnDef<TaskSummary, unknown>[] = [
    { id: "createdAt", header: "Ngày giao", cell: ({ row }) => formatDateTime(row.original.createdAt) },
    {
      id: "title",
      header: "Tên công việc",
      cell: ({ row }) => <span className="block max-w-[260px] truncate font-medium">{row.original.title}</span>,
    },
    { id: "branch", header: "Chi nhánh", cell: ({ row }) => row.original.branchName ?? "" },
    {
      id: "description",
      header: "Nội dung",
      cell: ({ row }) => (
        <span className="flex max-w-[320px] items-center gap-2 text-muted-foreground">
          <span className="truncate">{row.original.description}</span>
          {row.original.attachments.length > 0 && (
            <span className="flex shrink-0 items-center gap-0.5 text-xs">
              <Paperclip className="h-3.5 w-3.5" />
              {row.original.attachments.length}
            </span>
          )}
        </span>
      ),
    },
    { id: "assigner", header: "Người giao", cell: ({ row }) => row.original.assignerName },
    { id: "assignee", header: "Người nhận", cell: ({ row }) => row.original.assigneeName },
    {
      id: "dueAt",
      header: "Thời hạn",
      cell: ({ row }) => {
        const t = row.original;
        return (
          <div className="leading-tight">
            {t.dueAt && <div className="text-xs text-muted-foreground">{formatDateTime(t.dueAt)}</div>}
            <Countdown dueAt={t.dueAt} done={t.status === TASK_STATUS.DONE} completedAt={t.completedAt} />
          </div>
        );
      },
    },
    {
      id: "status",
      header: "Trạng thái",
      cell: ({ row }) => {
        const t = row.original;
        return renderStatus(t);
      },
    },
    {
      id: "actions",
      header: "",
      cell: ({ row }) => (
          <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => {
                setEditing(row.original);
                setFormOpen(true);
              }}
            >
              <Pencil className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-destructive hover:text-destructive"
              onClick={() => setDeleting(row.original)}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Quản lý công việc"
        description="Giao việc và theo dõi công việc hằng ngày"
        actions={
          <div className="flex items-center gap-2 max-md:w-full">
            <Button variant="outline" className="gap-1.5" onClick={() => setManager(EMPLOYEE_KIND.ASSIGNEE)}>
              <Users className="h-4 w-4" /> Nhân viên
            </Button>
            <Button
              className="gap-1.5 max-md:flex-1"
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
            >
              <Plus className="h-4 w-4" /> Giao việc
            </Button>
          </div>
        }
      />

      <div className="my-3 flex flex-wrap items-center gap-2 max-md:grid max-md:grid-cols-2 md:mt-0">
        <Select value={preset} onValueChange={(v) => setPreset(v as PeriodPreset)}>
          <SelectTrigger className="bg-card md:w-[170px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all_time">Tất cả</SelectItem>
            {PERIOD_PRESET_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {preset === "custom" && (
          <div className="flex items-center gap-2 max-md:col-span-2">
            <DatePicker value={customFrom} onChange={setCustomFrom} className="w-[130px]" />
            <span className="text-sm text-muted-foreground">-</span>
            <DatePicker value={customTo} onChange={setCustomTo} className="w-[130px]" />
          </div>
        )}
        <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as "all" | TaskStatus)}>
          <SelectTrigger className="bg-card md:w-[180px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tất cả trạng thái</SelectItem>
            {Object.values(TASK_STATUS).map((s) => (
              <SelectItem key={s} value={s}>
                {STATUS_LABELS[s]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={assigneeFilter} onValueChange={setAssigneeFilter}>
          <SelectTrigger className="bg-card md:w-[170px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tất cả người nhận</SelectItem>
            {employees?.map((e) => (
              <SelectItem key={e.id} value={e.id}>
                {e.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={branchFilter} onValueChange={setBranchFilter}>
          <SelectTrigger className="bg-card md:w-[160px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tất cả chi nhánh</SelectItem>
            {sortedBranches(branches).map((b) => (
              <SelectItem key={b.id} value={b.id}>
                {b.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="flex items-center gap-2 text-sm max-md:col-span-2 max-md:text-xs md:ml-auto">
          <span className="rounded-full bg-amber-50 px-3 py-1 font-medium text-amber-700">
            Chưa hoàn thành: {pendingCount}
          </span>
          <span className="rounded-full bg-success/10 px-3 py-1 font-medium text-success">
            Đã hoàn thành: {doneCount}
          </span>
        </div>
      </div>

      <DataTable
        columns={columns}
        data={list}
        isLoading={isLoading}
        emptyMessage="Chưa có công việc nào"
        onRowClick={(row) => setExpandedId((prev) => (prev === row.id ? null : row.id))}
        isRowSelected={(row) => row.id === expandedId}
        renderCard={(t) => (
          <div>
            <p className="text-[15px] font-medium leading-snug">{t.title}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {[t.assigneeName, t.branchName, formatDateTime(t.createdAt)].filter(Boolean).join(" · ")}
            </p>
            <div className="mt-2 flex items-center justify-between gap-2">
              <div className="text-xs">
                <Countdown dueAt={t.dueAt} done={t.status === TASK_STATUS.DONE} completedAt={t.completedAt} />
              </div>
              {renderStatus(t)}
            </div>
          </div>
        )}
        renderExpandedRow={(row) => (
          <Card className="shadow-none max-md:border-0">
            <CardContent className="space-y-3 p-4 text-sm max-md:p-0">
              <div>
                <p className="text-xs font-medium text-muted-foreground">Nội dung chi tiết</p>
                <p className="mt-1 whitespace-pre-wrap">{row.description || "Không có nội dung"}</p>
              </div>
              <AttachmentGallery attachments={row.attachments} />
              <div className="flex flex-wrap gap-x-8 gap-y-1 text-muted-foreground">
                <span>Giao lúc: {formatDateTime(row.createdAt)}</span>
                {row.dueAt && <span>Hạn hoàn thành: {formatDateTime(row.dueAt)}</span>}
                {row.completedAt && <span>Hoàn thành lúc: {formatDateTime(row.completedAt)}</span>}
                <span>Người giao: {row.assignerName}</span>
              </div>
              {isMobile && (
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" className="flex-1 gap-1.5" onClick={() => openEdit(row)}>
                    <Pencil className="h-4 w-4" /> Sửa
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1 gap-1.5 text-destructive hover:text-destructive"
                    onClick={() => setDeleting(row)}
                  >
                    <Trash2 className="h-4 w-4" /> Xóa
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        )}
      />

      <TaskFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        task={editing}
        onManage={setManager}
      />

      <EmployeeManagerDialog
        kind={manager === EMPLOYEE_KIND.ASSIGNER ? EMPLOYEE_KIND.ASSIGNER : EMPLOYEE_KIND.ASSIGNEE}
        open={manager === EMPLOYEE_KIND.ASSIGNER || manager === EMPLOYEE_KIND.ASSIGNEE}
        onOpenChange={(o) => !o && setManager(null)}
      />
      <BranchManagerDialog open={manager === "BRANCH"} onOpenChange={(o) => !o && setManager(null)} />

      <Dialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Xóa công việc</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Bạn có chắc muốn xóa công việc <span className="font-medium text-foreground">{deleting?.title}</span>?
            Hành động này không thể hoàn tác.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleting(null)}>
              Hủy
            </Button>
            <Button
              variant="destructive"
              disabled={deleteTask.isPending}
              onClick={() => deleting && deleteTask.mutate(deleting.id, { onSuccess: () => setDeleting(null) })}
            >
              {deleteTask.isPending ? "Đang xóa..." : "Xóa"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
