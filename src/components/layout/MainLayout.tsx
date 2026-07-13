import { Sidebar } from "./Sidebar";
import { MobileNav } from "./MobileNav";
import { Outlet } from "react-router-dom";
import { DebugConsole } from "@/components/DebugConsole";
import { cn } from "@/lib/utils";
import { useKeyboard } from "@/lib/mobile";

export function MainLayout() {
  const { keyboardOpen } = useKeyboard();

  return (
    <div className="min-h-screen app-shell-bg">
      <Sidebar />
      <main className="lg:pl-64 min-h-screen">
        {/* 添加顶部安全区域适配 pt-[env(safe-area-inset-top)] */}
        <div
          className={cn(
            "pt-[env(safe-area-inset-top)] p-4 lg:p-8 max-w-7xl mx-auto lg:pb-8",
            keyboardOpen ? "pb-4" : "pb-24"
          )}
        >
          <Outlet />
        </div>
      </main>
      <MobileNav />
      <DebugConsole />
    </div>
  );
}
