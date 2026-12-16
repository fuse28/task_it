"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { MenuIcon } from "lucide-react";
import Sidebar from "./MainSidebar";
import ProjectSidebar from "./ProjectSidebar";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";

interface MainLayoutProps {
  children: React.ReactNode;
}

export default function MainLayout({ children }: MainLayoutProps) {
  const pathname = usePathname();
  const isProjectRoute = pathname.startsWith("/projects/");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const ActiveSidebar = isProjectRoute ? ProjectSidebar : Sidebar;

  return (
    <div className="flex min-h-screen bg-background">
      {/* Sidebar stays put while the page scrolls */}
      <div className="sticky top-0 hidden h-screen md:block">
        <ActiveSidebar />
      </div>

      <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
        <SheetContent side="left" className="w-64 p-0 [&>button]:hidden">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <ActiveSidebar />
        </SheetContent>
      </Sheet>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-border bg-background/80 px-4 py-3 backdrop-blur-md md:hidden">
          <Button variant="ghost" size="icon" onClick={() => setMobileNavOpen(true)} aria-label="Open navigation">
            <MenuIcon className="size-5" />
          </Button>
          <Logo />
        </header>
        <main className="flex-1 overflow-auto px-4 py-6 sm:px-8 sm:py-8">
          <div className="animate-fade-in mx-auto w-full max-w-[1600px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
