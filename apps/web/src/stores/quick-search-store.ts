// Ô "Tìm nhanh" đang mở hay đóng: nút trên thanh đầu trang và phím Ctrl K cùng điều khiển.
import { create } from "zustand";

interface QuickSearchState {
  open: boolean;
  setOpen: (open: boolean) => void;
}

export const useQuickSearchStore = create<QuickSearchState>()((set) => ({
  open: false,
  setOpen: (open) => set({ open }),
}));
