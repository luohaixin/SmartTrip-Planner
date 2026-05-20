import { Sidebar } from "./Sidebar";
import { MobileNav } from "./MobileNav";
import { Outlet } from "react-router-dom";
import { DebugConsole } from "@/components/DebugConsole";

export function MainLayout() {
  return (
    <div className="min-h-screen bg-background">
      <Sidebar />
      <main className="lg:pl-64 min-h-screen">
        {/* 添加顶部安全区域适配 pt-[env(safe-area-inset-top)] */}
        <div className="pt-[env(safe-area-inset-top)] p-4 lg:p-8 max-w-7xl mx-auto pb-24 lg:pb-8">
          <Outlet />
        </div>
      </main>
      <MobileNav />
      <DebugConsole />
    </div>
  );
}
