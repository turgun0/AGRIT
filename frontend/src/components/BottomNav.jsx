import React from "react";
import { NavLink } from "react-router-dom";
import {
  Home,
  TrendingUp,
  Bot,
  Package,
  Users,
  BookOpen,
  Newspaper,
  Settings,
} from "lucide-react";

const items = [
  { to: "/", label: "Mening Xo‘jaliklarim", icon: Home, testid: "nav-my-farms" },
  { to: "/market", label: "Market", icon: TrendingUp, testid: "nav-market" },
  { to: "/ai", label: "AI Yordamchi", icon: Bot, testid: "nav-ai" },
  { to: "/rentals", label: "Ijara Bozori", icon: Package, testid: "nav-rentals" },
  { to: "/community", label: "Fermerlar Hamjamiyati", icon: Users, testid: "nav-community" },
  { to: "/lessons", label: "Darsliklar", icon: BookOpen, testid: "nav-lessons" },
  { to: "/news", label: "Yangiliklar", icon: Newspaper, testid: "nav-news" },
  { to: "/settings", label: "Sozlamalar", icon: Settings, testid: "nav-settings" },
];

export default function BottomNav() {
  return (
    <nav
      data-testid="bottom-nav"
      className="fixed bottom-0 left-0 right-0 z-50 border-t border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/75"
    >
      <div className="mx-auto grid max-w-3xl grid-cols-8 gap-1 px-2 py-2">
        {items.map((it) => {
          const Icon = it.icon;
          return (
            <NavLink
              key={it.to}
              to={it.to}
              data-testid={it.testid}
              className={({ isActive }) =>
                [
                  "group flex flex-col items-center justify-center rounded-xl px-1 py-2 text-[10px] sm:text-xs",
                  "transition-colors",
                  isActive
                    ? "bg-secondary text-secondary-foreground"
                    : "text-muted-foreground hover:bg-secondary/80 hover:text-secondary-foreground",
                ].join(" ")
              }
            >
              <Icon
                className="mb-1 h-5 w-5 transition-colors"
                aria-hidden="true"
              />
              <span className="line-clamp-2 text-center leading-tight">{it.label}</span>
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
