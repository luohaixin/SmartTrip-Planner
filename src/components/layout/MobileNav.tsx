import { NavLink } from "react-router-dom";
import { cn } from "@/lib/utils";
import { useKeyboard } from "@/lib/mobile";
import {
  Map,
  MessageSquare,
  Sparkles,
  Navigation,
  User,
} from "lucide-react";

interface NavItem {
  path: string;
  label: string;
  icon: React.ReactNode;
}

const navItems: NavItem[] = [
  {
    path: "/",
    label: "规划",
    icon: <Sparkles className="h-5 w-5" />,
  },
  {
    path: "/itineraries",
    label: "行程",
    icon: <Map className="h-5 w-5" />,
  },
  {
    path: "/map",
    label: "地图",
    icon: <Navigation className="h-5 w-5" />,
  },
  {
    path: "/chat",
    label: "AI",
    icon: <MessageSquare className="h-5 w-5" />,
  },
  {
    path: "/preferences",
    label: "我的",
    icon: <User className="h-5 w-5" />,
  },
];

export function MobileNav() {
  const { keyboardOpen } = useKeyboard();

  return (
    <nav
      className={cn(
        "fixed bottom-0 left-0 right-0 z-50 border-t border-white/70 bg-white/72 backdrop-blur-2xl transition-transform duration-200 lg:hidden pb-[env(safe-area-inset-bottom)] shadow-[0_-18px_50px_-35px_rgba(25,91,150,.65)]",
        keyboardOpen && "translate-y-full"
      )}
    >
      <div className="flex h-16 items-center justify-around px-2">
        {navItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            className={({ isActive }) =>
              cn(
                "flex flex-col items-center justify-center gap-1 flex-1 h-12 rounded-2xl py-2 text-xs font-semibold transition-all",
                isActive
                  ? "bg-blue-500/10 text-blue-700"
                  : "text-slate-500"
              )
            }
          >
            {item.icon}
            <span>{item.label}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
