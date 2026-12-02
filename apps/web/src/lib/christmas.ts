import { useSyncExternalStore } from "react";

const STORAGE_KEY = "smartpos-christmas-off";

/** Chỉ bật từ 1/12 đến hết 5/1 (giờ máy người dùng). Hết dịp tự tắt, không cần sửa code. */
export function isChristmasSeason(now: Date = new Date()): boolean {
  const month = now.getMonth(); // 0 = tháng 1
  const day = now.getDate();
  return month === 11 || (month === 0 && day <= 5);
}

const listeners = new Set<() => void>();

function readOff(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function setChristmasOff(off: boolean) {
  try {
    if (off) localStorage.setItem(STORAGE_KEY, "1");
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // trình duyệt chặn lưu trữ: bỏ qua, vẫn đổi được trong phiên này
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** true = đang bật hiệu ứng Giáng sinh (đúng dịp và người dùng chưa tắt). */
export function useChristmasOn(): boolean {
  const off = useSyncExternalStore(subscribe, readOff, () => false);
  return isChristmasSeason() && !off;
}
