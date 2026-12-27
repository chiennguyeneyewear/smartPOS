import { useState } from "react";
import { Share, SquarePlus, X } from "lucide-react";

const DISMISSED_KEY = "smartpos-install-hint";

// True on an iPhone/iPad browser tab, false once SmartPOS has been opened from the home screen.
export function canInstallOnIos() {
  const ua = navigator.userAgent;
  const ios = /iPad|iPhone|iPod/.test(ua) || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
  const standalone =
    (navigator as Navigator & { standalone?: boolean }).standalone === true ||
    window.matchMedia("(display-mode: standalone)").matches;
  return ios && !standalone;
}

export function InstallSteps() {
  return (
    <ol className="space-y-2 text-sm">
      <li className="flex items-center gap-2">
        <Share className="h-4 w-4 shrink-0 text-primary" />
        Bấm nút Chia sẻ ở thanh dưới của Safari
      </li>
      <li className="flex items-center gap-2">
        <SquarePlus className="h-4 w-4 shrink-0 text-primary" />
        Chọn "Thêm vào MH chính", rồi bấm Thêm
      </li>
    </ol>
  );
}

// Shown once on iPhone Safari: how to put SmartPOS on the home screen so it opens like an app.
export function InstallHint() {
  const [open, setOpen] = useState(() => canInstallOnIos() && !localStorage.getItem(DISMISSED_KEY));
  if (!open) return null;

  return (
    <div className="relative mb-3 rounded-xl border bg-card p-3 pr-12">
      <p className="mb-2 text-sm font-semibold">Dùng SmartPOS như một app</p>
      <InstallSteps />
      <button
        type="button"
        aria-label="Đóng hướng dẫn"
        onClick={() => {
          localStorage.setItem(DISMISSED_KEY, "1");
          setOpen(false);
        }}
        className="absolute right-1 top-1 flex h-10 w-10 items-center justify-center text-muted-foreground"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
