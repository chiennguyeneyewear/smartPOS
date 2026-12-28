// Số vừa đổi thì "lấy nét" từ mờ sang rõ, như vừa đeo kính vào. Tắt "Chuyển động mượt" thì đứng yên.
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function FocusValue({ value, className, children }: { value: unknown; className?: string; children: ReactNode }) {
  return (
    <span key={String(value)} className={cn("focus-in inline-block", className)}>
      {children}
    </span>
  );
}
