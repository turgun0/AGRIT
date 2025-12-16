import React from "react";
import { Outlet } from "react-router-dom";
import BottomNav from "@/components/BottomNav";

export default function AgritLayout({ topBar }) {
  return (
    <div data-testid="agrit-layout" className="min-h-screen bg-background text-foreground">
      <div className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur supports-[backdrop-filter]:bg-background/70">
        {topBar}
      </div>

      <main data-testid="main-content" className="pb-20">
        <Outlet />
      </main>

      <BottomNav />
    </div>
  );
}
