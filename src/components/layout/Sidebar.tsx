import { NavLink } from "react-router-dom";
import { cn } from "@/lib/utils";
import {
  Map,
  MessageSquare,
  Settings,
  User,
  Sparkles,
  Menu,
  X,
  Navigation,
} from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";

interface NavItem {
  path: string;
  label: string;
  icon: React.ReactNode;
}

const navItems: NavItem[] = [
  {
    path: "/",
    label: "行程规划",
    icon: <Sparkles className="h-5 w-5" />,
  },
  {
    path: "/itineraries",
    label: "我的行程",
    icon: <Map className="h-5 w-5" />,
  },
  {
    path: "/map",
    label: "地图服务",
    icon: <Navigation className="h-5 w-5" />,
  },
  {
    path: "/chat",
    label: "AI 助手",
    icon: <MessageSquare className="h-5 w-5" />,
  },
];

const bottomNavItems: NavItem[] = [
  {
    path: "/preferences",
    label: "偏好设置",
    icon: <User className="h-5 w-5" />,
  },
  {
    path: "/settings",
    label: "系统设置",
    icon: <Settings className="h-5 w-5" />,
  },
];

export function Sidebar() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const NavItemComponent = ({ item }: { item: NavItem }) => (
    <NavLink
      to={item.path}
      onClick={() => setIsMobileMenuOpen(false)}
      className={({ isActive }) =>
        cn(
          "flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-semibold transition-all",
          isActive
            ? "bg-gradient-to-r from-blue-600 to-cyan-500 text-white shadow-lg shadow-blue-500/20"
            : "text-slate-600 hover:bg-white/70 hover:text-slate-950"
        )
      }
    >
      {item.icon}
      {item.label}
    </NavLink>
  );

  return (
    <>
      {/* Mobile menu button */}
      <div className="lg:hidden fixed top-4 left-4 z-[60] safe-area-top">
        <Button
          variant="outline"
          size="icon"
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
        >
          {isMobileMenuOpen ? (
            <X className="h-5 w-5" />
          ) : (
            <Menu className="h-5 w-5" />
          )}
        </Button>
      </div>

      {/* Mobile overlay */}
      {isMobileMenuOpen && (
        <div
          className="lg:hidden fixed inset-0 bg-black/50 z-[55]"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar - 提高 z-index 到 60，确保在底部导航栏(z-50)之上 */}
      <aside
        className={cn(
          "fixed left-0 top-0 z-[60] h-screen w-64 border-r border-white/70 bg-white/70 backdrop-blur-2xl shadow-[18px_0_60px_-45px_rgba(25,91,150,.65)] transition-transform duration-300 lg:translate-x-0",
          isMobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="absolute inset-y-0 left-0 w-1.5 bg-gradient-to-b from-blue-500 via-cyan-400 to-emerald-300" />
        <div className="flex h-full flex-col">
          {/* Logo - 添加安全区域适配 */}
          <div className="flex items-center border-b px-6 pt-[env(safe-area-inset-top)]">
            <div className="flex items-center gap-3 font-bold text-xl py-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-cyan-400 text-white shadow-lg shadow-blue-500/20">
                <Map className="h-5 w-5" />
              </div>
              <div>
                <span className="block leading-tight">智游规划</span>
                <span className="block text-xs font-medium text-slate-500">Sky travel AI</span>
              </div>
            </div>
          </div>

          {/* Navigation */}
          <nav className="flex-1 space-y-1 p-4 overflow-y-auto">
            <div className="mb-6">
              <p className="mb-3 px-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                主要功能
              </p>
              {navItems.map((item) => (
                <NavItemComponent key={item.path} item={item} />
              ))}
            </div>
          </nav>

          {/* Bottom Navigation - 添加底部安全区域 */}
          <div className="border-t border-white/70 p-4 space-y-1 pb-[env(safe-area-inset-bottom)]">
            {bottomNavItems.map((item) => (
              <NavItemComponent key={item.path} item={item} />
            ))}
          </div>
        </div>
      </aside>
    </>
  );
}
