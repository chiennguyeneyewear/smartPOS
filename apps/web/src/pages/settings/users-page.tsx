import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import type { ColumnDef } from "@tanstack/react-table";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { MENU_ITEM_LABELS, MENU_ITEMS, DEFAULT_MENU_ACCESS, type RoleName } from "@smartpos/shared";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable } from "@/components/shared/data-table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuthStore } from "@/stores/auth-store";
import { useBranches } from "@/features/branches/hooks";
import { useCreateUser, useDeleteUser, useRoles, useUpdateUser, useUsers } from "@/features/users/hooks";
import type { CreateUserInput, RoleRow, UserRow } from "@/features/users/api";

const ROLE_LABELS: Record<string, string> = {
  admin: "Quản trị viên",
  manager: "Quản lý",
  cashier: "Thu ngân",
  warehouse: "Thủ kho",
};

const MENU_KEYS = Object.values(MENU_ITEMS);

// Bỏ qua khóa menu cũ không còn trang (ví dụ nhà cung cấp) để không hiện chữ mã trên màn hình.
function menuText(keys: string[]) {
  const known = MENU_KEYS.filter((key) => keys.includes(key));
  if (known.length === MENU_KEYS.length) return "Tất cả menu";
  return known.map((key) => MENU_ITEM_LABELS[key]).join(", ");
}

interface FormValues {
  username: string;
  password: string;
  roleId: string;
}

function emptyForm(): FormValues {
  return { username: "", password: "", roleId: "" };
}

export function UsersPage() {
  const [open, setOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserRow | null>(null);
  const [deletingUser, setDeletingUser] = useState<UserRow | null>(null);
  const [selectedMenu, setSelectedMenu] = useState<string[]>([]);
  const [isActive, setIsActive] = useState(true);
  const [branchId, setBranchId] = useState("");

  const currentUserId = useAuthStore((s) => s.user?.id);
  const { data: users, isLoading } = useUsers();
  const { data: roles } = useRoles();
  const { data: branches } = useBranches();
  const createUser = useCreateUser();
  const updateUser = useUpdateUser();
  const deleteUser = useDeleteUser();

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<FormValues>({ defaultValues: emptyForm() });

  const roleId = watch("roleId");
  const isEditing = !!editingUser;

  function roleName(id: string): string {
    return roles?.find((r) => r.id === id)?.name ?? "";
  }

  // When creating a new user (not editing) and the role changes, prefill the menu
  // checkboxes with that role's sensible default so the admin usually doesn't need
  // to touch them — they can still uncheck/check individual items afterward.
  useEffect(() => {
    if (isEditing || !roleId) return;
    const name = roleName(roleId) as RoleName;
    setSelectedMenu(DEFAULT_MENU_ACCESS[name] ?? []);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roleId, isEditing]);

  function toggleMenu(key: string) {
    setSelectedMenu((prev) => (prev.includes(key) ? prev.filter((m) => m !== key) : [...prev, key]));
  }

  function openCreateDialog() {
    setEditingUser(null);
    reset(emptyForm());
    setSelectedMenu([]);
    setIsActive(true);
    setOpen(true);
  }

  function openEditDialog(user: UserRow) {
    setEditingUser(user);
    reset({ username: user.username, password: "", roleId: user.roleId });
    setSelectedMenu(user.menuAccess);
    setIsActive(user.isActive);
    setBranchId(user.defaultBranchId ?? user.branches[0]?.id ?? "");
    setOpen(true);
  }

  const onSubmit = handleSubmit((values) => {
    if (editingUser) {
      updateUser.mutate(
        {
          id: editingUser.id,
          input: {
            username: values.username,
            roleId: values.roleId,
            isActive,
            menuAccess: selectedMenu,
            ...(branchId ? { branchIds: [branchId], defaultBranchId: branchId } : {}),
            ...(values.password ? { password: values.password } : {}),
          },
        },
        { onSuccess: () => setOpen(false) },
      );
      return;
    }
    // New accounts get access to every branch — there's no per-user branch
    // picker in this dialog anymore.
    createUser.mutate(
      {
        username: values.username,
        password: values.password,
        roleId: values.roleId,
        branchIds: branches?.map((b) => b.id) ?? [],
        menuAccess: selectedMenu,
      } satisfies CreateUserInput,
      { onSuccess: () => setOpen(false) },
    );
  });

  function confirmDelete() {
    if (!deletingUser) return;
    deleteUser.mutate(deletingUser.id, { onSuccess: () => setDeletingUser(null) });
  }

  const columns: ColumnDef<UserRow, any>[] = [
    { accessorKey: "username", header: "Tên đăng nhập", cell: ({ row }) => <span className="font-medium">{row.original.username}</span> },
    { accessorKey: "role", header: "Vai trò", cell: ({ getValue }) => ROLE_LABELS[getValue() as string] ?? (getValue() as string) },
    {
      id: "menuAccess",
      header: "Menu được xem",
      cell: ({ row }) => (
        <p className="max-w-[440px] whitespace-normal leading-snug text-muted-foreground">{menuText(row.original.menuAccess)}</p>
      ),
    },
    {
      id: "branch",
      header: "Cơ sở phụ trách",
      cell: ({ row }) => {
        const branch = row.original.branches.find((b) => b.id === row.original.defaultBranchId) ?? row.original.branches[0];
        if (!branch) return "Tất cả cơ sở";
        return branch.name === branch.code ? branch.name : `${branch.name} (${branch.code})`;
      },
    },
    {
      accessorKey: "isActive",
      header: "Trạng thái",
      // chỉ tài khoản bị khóa mới cần nổi bật
      cell: ({ getValue }) =>
        getValue() ? <span className="text-muted-foreground">Hoạt động</span> : <Badge variant="destructive">Đã khóa</Badge>,
    },
    {
      id: "actions",
      header: "",
      cell: ({ row }) => (
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="sm" className="gap-1.5" onClick={() => openEditDialog(row.original)}>
            <Pencil className="h-3.5 w-3.5" /> Sửa
          </Button>
          {row.original.id !== currentUserId && (
            <Button
              variant="ghost"
              size="sm"
              className="gap-1.5 text-destructive hover:text-destructive"
              onClick={() => setDeletingUser(row.original)}
            >
              <Trash2 className="h-3.5 w-3.5" /> Xóa
            </Button>
          )}
        </div>
      ),
    },
  ];

  const isPending = createUser.isPending || updateUser.isPending;

  return (
    <div>
      <PageHeader
        title="Nhân viên"
        actions={
          <Button onClick={openCreateDialog} className="gap-1.5">
            <Plus className="h-4 w-4" /> Thêm nhân viên
          </Button>
        }
      />
      <DataTable
        columns={columns}
        data={users ?? []}
        isLoading={isLoading}
        emptyMessage="Chưa có nhân viên"
        renderCard={(u) => {
          const branch = u.branches.find((b) => b.id === u.defaultBranchId) ?? u.branches[0];
          return (
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-base font-medium">
                  {u.username}
                  {!u.isActive && <Badge variant="destructive">Đã khóa</Badge>}
                </div>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {ROLE_LABELS[u.role] ?? u.role} · {branch?.name ?? "Tất cả cơ sở"}
                </p>
              </div>
              <Button variant="outline" size="icon" aria-label={`Sửa ${u.username}`} onClick={() => openEditDialog(u)}>
                <Pencil className="h-4 w-4" />
              </Button>
              {u.id !== currentUserId && (
                <Button
                  variant="outline"
                  size="icon"
                  aria-label={`Xóa ${u.username}`}
                  className="text-destructive hover:text-destructive"
                  onClick={() => setDeletingUser(u)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              )}
            </div>
          );
        }}
      />

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{isEditing ? `Sửa nhân viên — ${editingUser?.username}` : "Thêm nhân viên"}</DialogTitle>
          </DialogHeader>
          <form className="space-y-4" onSubmit={onSubmit}>
            <div className="space-y-1.5">
              <Label>Tên đăng nhập</Label>
              <Input autoCapitalize="none" autoCorrect="off" {...register("username", { required: true })} />
              {errors.username && <p className="text-xs text-destructive">Bắt buộc</p>}
            </div>
            <div className="space-y-1.5">
              <Label>{isEditing ? "Mật khẩu mới (để trống nếu không đổi)" : "Mật khẩu"}</Label>
              <Input type="password" autoComplete="new-password" {...register("password", { required: !isEditing, minLength: 6 })} />
            </div>
            <div className="space-y-1.5">
              <Label>Vai trò</Label>
              <Select value={roleId} onValueChange={(v) => setValue("roleId", v)}>
                <SelectTrigger>
                  <SelectValue placeholder="Chọn vai trò" />
                </SelectTrigger>
                <SelectContent>
                  {roles?.map((r: RoleRow) => (
                    <SelectItem key={r.id} value={r.id}>
                      {ROLE_LABELS[r.name] ?? r.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {isEditing && (
              <div className="space-y-1.5">
                <Label>Cơ sở phụ trách</Label>
                <Select value={branchId} onValueChange={setBranchId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Chọn cơ sở" />
                  </SelectTrigger>
                  <SelectContent>
                    {branches?.map((b) => (
                      <SelectItem key={b.id} value={b.id}>
                        {b.name} ({b.code})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  Cơ sở này sẽ được dùng để bán hàng và in tên/địa chỉ/SĐT trên hóa đơn khi tài khoản này đăng
                  nhập.
                </p>
              </div>
            )}
            <div className="space-y-1.5">
              <Label>Menu được phép xem</Label>
              <div className="flex flex-wrap gap-2">
                {MENU_KEYS.map((key) => (
                  <button
                    type="button"
                    key={key}
                    onClick={() => toggleMenu(key)}
                    className={
                      selectedMenu.includes(key)
                        ? "rounded-md border border-primary bg-primary px-2.5 py-1 text-xs text-primary-foreground touch:py-2.5 touch:text-sm"
                        : "rounded-md border px-2.5 py-1 text-xs text-muted-foreground touch:py-2.5 touch:text-sm"
                    }
                  >
                    {MENU_ITEM_LABELS[key]}
                  </button>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">
                Chỉ áp dụng cho menu hiển thị — quyền thao tác (thêm/sửa/xóa) vẫn theo vai trò.
              </p>
            </div>
            {isEditing && (
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
                Tài khoản đang hoạt động
              </label>
            )}
            <DialogFooter>
              <Button type="submit" disabled={isPending}>
                {isPending ? "Đang lưu..." : "Lưu nhân viên"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!deletingUser} onOpenChange={(o) => !o && setDeletingUser(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Xóa nhân viên</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Bạn có chắc chắn muốn xóa tài khoản{" "}
            <span className="font-medium text-foreground">{deletingUser?.username}</span>? Hành động này không thể
            hoàn tác.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeletingUser(null)}>
              Hủy
            </Button>
            <Button variant="destructive" onClick={confirmDelete} disabled={deleteUser.isPending}>
              {deleteUser.isPending ? "Đang xóa..." : "Xóa nhân viên"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
