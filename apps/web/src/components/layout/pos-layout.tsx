import { Outlet } from "react-router-dom";

export function PosLayout() {
  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-background">
      <main className="min-h-0 flex-1 overflow-hidden">
        <Outlet />
      </main>
    </div>
  );
}
