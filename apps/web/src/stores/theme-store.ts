// Giao diện sáng, tối hoặc theo máy. Nhớ riêng trên từng máy, mặc định là sáng như trước.
import { create } from "zustand";
import { persist } from "zustand/middleware";

export type Theme = "light" | "dark" | "auto";

interface ThemeState {
  theme: Theme;
  setTheme: (theme: Theme) => void;
}

export const useThemeStore = create<ThemeState>()(
  persist((set) => ({ theme: "light", setTheme: (theme) => set({ theme }) }), { name: "smartpos-theme" }),
);

const darkQuery = window.matchMedia("(prefers-color-scheme: dark)");

function paint() {
  const { theme } = useThemeStore.getState();
  const dark = theme === "dark" || (theme === "auto" && darkQuery.matches);
  document.documentElement.classList.toggle("dark", dark);
  // thanh trạng thái iPhone đổi màu theo đầu trang
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#1a1e28" : "#ffffff");
}

export function startTheme() {
  paint();
  useThemeStore.subscribe(paint);
  darkQuery.addEventListener("change", paint);
}
