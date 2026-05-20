import { NavLink } from "react-router-dom";
import { cn } from "@/lib/utils";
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
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 border-t bg-background lg:hidden pb-[env(safe-area-inset-bottom)]">
      <div className="flex h-16 items-center justify-around">
        {navItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            className={({ isActive }) =>
              cn(
                "flex flex-col items-center justify-center gap-1 flex-1 h-full py-2",
                isActive
                  ? "text-primary"
                  : "text-muted-foreground"
              )
            }
          >
            {item.icon}
            <span className="text-xs">{item.label}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
