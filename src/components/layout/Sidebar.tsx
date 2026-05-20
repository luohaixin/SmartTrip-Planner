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
          "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
          isActive
            ? "bg-primary text-primary-foreground"
            : "text-muted-foreground hover:bg-accent hover:text-foreground"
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
          "fixed left-0 top-0 z-[60] h-screen w-64 border-r bg-card transition-transform duration-300 lg:translate-x-0",
          isMobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex h-full flex-col">
          {/* Logo - 添加安全区域适配 */}
          <div className="flex items-center border-b px-6 pt-[env(safe-area-inset-top)]">
            <div className="flex items-center gap-2 font-bold text-xl py-4">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <Map className="h-5 w-5" />
              </div>
              <span>智游规划</span>
            </div>
          </div>

          {/* Navigation */}
          <nav className="flex-1 space-y-1 p-4 overflow-y-auto">
            <div className="mb-6">
              <p className="mb-2 px-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                主要功能
              </p>
              {navItems.map((item) => (
                <NavItemComponent key={item.path} item={item} />
              ))}
            </div>
          </nav>

          {/* Bottom Navigation - 添加底部安全区域 */}
          <div className="border-t p-4 space-y-1 pb-[env(safe-area-inset-bottom)]">
            {bottomNavItems.map((item) => (
              <NavItemComponent key={item.path} item={item} />
            ))}
          </div>
        </div>
      </aside>
    </>
  );
}
