import { useLayoutEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useIsMobile } from "@/hooks/use-is-mobile";

// Hai chỗ trống trên thanh trên cùng (chỉ màn hình rộng): tên trang bên trái, nút của trang bên phải.
export const PAGE_TITLE_SLOT_ID = "page-title-slot";
export const PAGE_ACTIONS_SLOT_ID = "page-actions-slot";

interface PageHeaderProps {
  title: string;
  actions?: ReactNode;
}

// Máy tính: tên trang và nút nằm ngay trên thanh trên, khỏi tốn thêm một hàng và nút chính luôn ở một chỗ.
// Điện thoại: thanh trên đã ghi tên trang, ở đây chỉ còn hàng nút.
export function PageHeader({ title, actions }: PageHeaderProps) {
  const isMobile = useIsMobile();
  const [slots, setSlots] = useState<{ title: HTMLElement; actions: HTMLElement } | null>(null);

  useLayoutEffect(() => {
    const titleSlot = document.getElementById(PAGE_TITLE_SLOT_ID);
    const actionsSlot = document.getElementById(PAGE_ACTIONS_SLOT_ID);
    setSlots(titleSlot && actionsSlot ? { title: titleSlot, actions: actionsSlot } : null);
  }, [isMobile]);

  if (isMobile) {
    return actions ? <div className="mb-3 flex w-full flex-wrap items-center justify-end gap-2">{actions}</div> : null;
  }
  if (!slots) return null;

  return (
    <>
      {createPortal(<h1 className="truncate text-lg font-semibold">{title}</h1>, slots.title)}
      {actions && createPortal(actions, slots.actions)}
    </>
  );
}
