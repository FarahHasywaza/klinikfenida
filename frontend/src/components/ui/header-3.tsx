"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { ChevronDown, Menu, X } from "lucide-react";
import { Dialog, NavigationMenu } from "radix-ui";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type HeaderProps = {
  brand: ReactNode;
  links: readonly (readonly [label: string, href: string, children?: readonly (readonly [label: string, href: string])[]])[];
  staffLink: ReactNode;
  action: ReactNode;
};

const desktopLink = "inline-flex min-h-10 items-center gap-1 rounded-md px-2.5 hover:bg-fenida-tint hover:text-fenida focus-visible:outline-2 focus-visible:outline-ring xl:px-3";
const panelLink = "flex min-h-11 items-center rounded-md px-3 hover:bg-fenida-tint hover:text-fenida focus-visible:outline-2 focus-visible:outline-ring";

export function Header({ brand, links, staffLink, action }: HeaderProps) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [mainMenu, setMainMenu] = useState("");

  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 10);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 64rem)");
    const closeOnDesktop = () => {
      if (desktop.matches) setOpen(false);
      else setMainMenu("");
    };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);

  return (
    <header className={cn("sticky top-0 z-50 border-b", scrolled ? "border-slate-200 bg-[var(--background)] has-[+main>[data-home-hero]]:bg-fenida-tint" : "border-transparent")}>
      <div className="mx-auto flex h-14 max-w-5xl items-center gap-2 px-4 lg:gap-3 xl:gap-4">
        {brand}
        <NavigationMenu.Root value={mainMenu} onValueChange={setMainMenu} aria-label="Navigasi utama" className="hidden text-sm font-medium whitespace-nowrap text-slate-700 lg:block">
          <NavigationMenu.List className="flex items-center gap-1">
            {links.map(([label, href, children]) => (
              <NavigationMenu.Item key={href} className="relative">
                {children ? (
                  <>
                    <NavigationMenu.Trigger className={cn(desktopLink, "group data-[state=open]:bg-fenida-tint")}>
                      {label}
                      <ChevronDown aria-hidden="true" className="size-3 group-data-[state=open]:rotate-180" />
                    </NavigationMenu.Trigger>
                    <NavigationMenu.Content className="absolute top-full left-0 min-w-48 pt-2">
                      <ul className="flex flex-col gap-1 rounded-lg border border-slate-200 bg-white p-1 shadow-lg">
                        {[[label, href], ...children].map(([label, href]) => (
                          <li key={href}><NavigationMenu.Link asChild><Link href={href} className={panelLink}>{label}</Link></NavigationMenu.Link></li>
                        ))}
                      </ul>
                    </NavigationMenu.Content>
                  </>
                ) : (
                  <NavigationMenu.Link asChild><Link href={href} className={desktopLink}>{label}</Link></NavigationMenu.Link>
                )}
              </NavigationMenu.Item>
            ))}
          </NavigationMenu.List>
        </NavigationMenu.Root>
        <div className="ml-auto hidden shrink-0 items-center gap-2 whitespace-nowrap lg:flex">
          {staffLink}
          {action}
        </div>
        <div className="ml-auto hidden min-[375px]:block lg:hidden">{action}</div>

        <Dialog.Root open={open} onOpenChange={setOpen}>
          <Dialog.Trigger asChild>
            <Button variant="outline" size="icon-lg" aria-label="Buka menu" className="ml-auto min-[375px]:ml-0 lg:hidden">
              <Menu aria-hidden="true" />
            </Button>
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 z-50 bg-white/95 backdrop-blur-lg" />
            <Dialog.Content aria-describedby={undefined} className="fixed inset-0 z-50 overflow-y-auto text-sm outline-none">
              <Dialog.Title className="sr-only">Navigasi utama</Dialog.Title>
              <div className="mx-auto flex min-h-full w-full max-w-lg flex-col px-4 sm:px-6">
                <div className="flex h-14 shrink-0 items-center justify-between border-b border-slate-200">
                  <Dialog.Close asChild>{brand}</Dialog.Close>
                  <Dialog.Close asChild>
                    <Button variant="outline" size="icon-lg" aria-label="Tutup menu"><X aria-hidden="true" /></Button>
                  </Dialog.Close>
                </div>
                <nav aria-label="Navigasi utama" className="flex flex-1 flex-col gap-1 py-4 font-semibold text-slate-700">
                  {links.flatMap(([label, href, children]) => [[label, href], ...(children ?? [])]).map(([label, href]) => (
                    <Dialog.Close asChild key={href}><Link href={href} className={panelLink}>{label}</Link></Dialog.Close>
                  ))}
                </nav>
                <div className="flex flex-col gap-2 border-t border-slate-200 py-4 [&>a]:min-h-11 [&>a]:w-full">
                  <Dialog.Close asChild>{staffLink}</Dialog.Close>
                  <Dialog.Close asChild>{action}</Dialog.Close>
                </div>
              </div>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </div>
    </header>
  );
}
