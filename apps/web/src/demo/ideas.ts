// BẢN MẪU: mỗi ý tưởng là một công tắc, để chủ tiệm bật tắt và so ngay trên màn hình đang dùng.
// Chỉ có trên nhánh bản mẫu. Ý nào được chọn thì làm hẳn vào trang, rồi bỏ công tắc.
import { create } from "zustand";
import { persist } from "zustand/middleware";

export const IDEAS = [
  { key: "mau", name: "Màu và khung mới", hint: "Menu và thanh bán hàng màu xanh mực, thẻ mềm hơn, màn đăng nhập mới", to: "/dashboard" },
  { key: "tranh", name: "Hình vẽ cho từng loại hàng", hint: "Gọng, tròng, kính mát, phụ kiện nhìn là biết. Món có ảnh thật vẫn hiện ảnh", to: "/pos" },
  { key: "phieu", name: "Phiếu giấy ở quầy", hint: "Số tiền xếp như tờ hóa đơn, ra đơn xong thấy tờ phiếu chạy ra", to: "/pos" },
  { key: "muot", name: "Chuyển động mượt", hint: "Trang hiện nhẹ, số tiền đổi thì rõ nét dần, nút lún khi bấm", to: "/pos" },
  { key: "tim", name: "Tìm nhanh mọi thứ", hint: "Một ô tìm khách, hàng và trang. Máy tính bấm Ctrl K", to: null },
  { key: "nhip", name: "Giờ đông khách", hint: "Bảng màu ở Tổng quan cho biết thứ mấy, giờ nào đông, để xếp người", to: "/dashboard" },
  { key: "coso", name: "Màu riêng cho mỗi cơ sở", hint: "Quầy ghi rõ đơn đang tính cho cơ sở nào, danh sách đơn có chấm màu", to: "/orders" },
] as const;

export type IdeaKey = (typeof IDEAS)[number]["key"];
export type Theme = "light" | "dark" | "auto";

interface IdeaState {
  fresh: boolean; // false = xem đúng bản đang chạy
  on: Record<IdeaKey, boolean>;
  theme: Theme;
  seen: boolean;
  panelOpen: boolean;
  searchOpen: boolean;
  setFresh: (fresh: boolean) => void;
  toggle: (key: IdeaKey) => void;
  setTheme: (theme: Theme) => void;
  setPanelOpen: (open: boolean) => void;
  setSearchOpen: (open: boolean) => void;
}

const ALL_ON = Object.fromEntries(IDEAS.map((i) => [i.key, true])) as Record<IdeaKey, boolean>;

export const useIdeas = create<IdeaState>()(
  persist(
    (set) => ({
      fresh: true,
      on: ALL_ON,
      theme: "light",
      seen: false,
      panelOpen: false,
      searchOpen: false,
      setFresh: (fresh) => set({ fresh }),
      toggle: (key) => set((s) => ({ on: { ...s.on, [key]: !s.on[key] } })),
      setTheme: (theme) => set({ theme }),
      setPanelOpen: (panelOpen) => set((s) => ({ panelOpen, seen: s.seen || !panelOpen })),
      setSearchOpen: (searchOpen) => set({ searchOpen }),
    }),
    {
      name: "smartpos-y-tuong",
      partialize: ({ fresh, on, theme, seen }) => ({ fresh, on, theme, seen }),
      merge: (saved, current) => {
        const s = (saved ?? {}) as Partial<IdeaState>;
        return { ...current, ...s, on: { ...current.on, ...s.on } };
      },
    },
  ),
);

export function useIdea(key: IdeaKey) {
  return useIdeas((s) => s.fresh && s.on[key]);
}

const darkQuery = window.matchMedia("(prefers-color-scheme: dark)");

function paint() {
  const { fresh, on, theme } = useIdeas.getState();
  const root = document.documentElement;
  for (const { key } of IDEAS) root.toggleAttribute(`data-y-${key}`, fresh && on[key]);
  const dark = fresh && (theme === "dark" || (theme === "auto" && darkQuery.matches));
  root.classList.toggle("dark", dark);
  // thanh trạng thái iPhone đổi màu theo đầu trang
  const bar = dark ? "#121722" : "#ffffff";
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", bar);
}

export function startIdeas() {
  paint();
  useIdeas.subscribe(paint);
  darkQuery.addEventListener("change", paint);
}
