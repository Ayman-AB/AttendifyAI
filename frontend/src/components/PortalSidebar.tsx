'use client';

import { ReactNode, useState } from 'react';
import Link from 'next/link';
import type { LucideIcon } from 'lucide-react';
import { LogOut, Pin, PinOff } from 'lucide-react';

export interface SidebarNavItem {
  path: string;
  label: string;
  icon: LucideIcon;
}

export interface SidebarSection {
  title: string;
  items: SidebarNavItem[];
}

interface PortalSidebarProps {
  brandHref: string;
  portalSubtitle: string;
  navAriaLabel: string;
  sections: SidebarSection[];
  pathname: string;
  onLogout: () => void;
  isPinned: boolean;
  onTogglePin: () => void;
  footerExtra?: (isExpanded: boolean) => ReactNode;
}

export function PortalBrandIcon() {
  return (
    <svg aria-hidden="true" viewBox="80 102 295 292"
      className="h-8 w-8 shrink-0 overflow-hidden rounded-lg">
      <image href="/attendifyai-logo.png" width="1600" height="533" />
    </svg>
  );
}

export default function PortalSidebar({
  brandHref,
  portalSubtitle,
  navAriaLabel,
  sections,
  pathname,
  onLogout,
  isPinned,
  onTogglePin,
  footerExtra,
}: PortalSidebarProps) {
  const [isHovered, setIsHovered] = useState(false);
  const isExpanded = isPinned || isHovered;

  return (
    <aside
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocus={() => setIsHovered(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setIsHovered(false);
        }
      }}
      className={`fixed inset-y-0 left-0 z-40 hidden flex-col justify-between overflow-hidden border-r border-[#dbe4f1] bg-[#f5f8ff] transition-[width,box-shadow] duration-200 ease-out dark:border-[#28384e] dark:bg-[#0c1423] md:flex ${
        isExpanded
          ? isPinned
            ? 'w-64'
            : 'w-64 shadow-xl shadow-black/10 dark:shadow-black/40'
          : 'w-[72px]'
      }`}
    >
      <div>
        {/* Brand Header */}
        <div className="flex h-16 items-center justify-between border-b border-[#dbe4f1] px-5 dark:border-[#28384e]">
          <Link href={brandHref} className="flex min-w-0 items-center gap-3 group">
            <PortalBrandIcon />
            <div
              className={`min-w-0 whitespace-nowrap transition-all duration-200 ${
                isExpanded ? 'opacity-100 translate-x-0' : 'opacity-0 -translate-x-1 pointer-events-none'
              }`}
            >
              <p className="font-serif text-base font-bold leading-none text-[#1a1c1b] dark:text-white">
                AttendifyAI
              </p>
              <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7e848a] dark:text-slate-400">
                {portalSubtitle}
              </p>
            </div>
          </Link>

          <button
            type="button"
            onClick={onTogglePin}
            title={isPinned ? 'Unpin sidebar (auto-collapse)' : 'Pin sidebar open'}
            aria-label={isPinned ? 'Unpin sidebar' : 'Pin sidebar open'}
            className={`shrink-0 rounded p-1.5 text-[#7e848a] hover:bg-[#edf3ff] hover:text-[#1a1c1b] dark:text-slate-400 dark:hover:bg-[#19273c] dark:hover:text-white transition-all duration-150 ${
              isExpanded ? 'opacity-100 scale-100' : 'opacity-0 scale-90 pointer-events-none'
            }`}
          >
            {isPinned ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
          </button>
        </div>

        {/* Navigation Links */}
        <nav aria-label={navAriaLabel} className="px-3 py-5 space-y-4">
          {sections.map((section) => (
            <div key={section.title}>
              <div className="mb-1.5 flex h-5 items-center px-3.5">
                {isExpanded ? (
                  <p className="whitespace-nowrap text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7e848a] dark:text-slate-500 transition-opacity duration-150">
                    {section.title}
                  </p>
                ) : (
                  <div className="mx-auto h-px w-5 bg-[#dbe4f1] dark:bg-[#28384e]" />
                )}
              </div>
              <div className="space-y-1">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = pathname === item.path;
                  return (
                    <Link
                      key={item.path}
                      href={item.path}
                      title={!isExpanded ? item.label : undefined}
                      aria-current={isActive ? 'page' : undefined}
                      className={`flex items-center gap-3 px-3.5 py-2.5 text-sm rounded transition-colors border-l-2 overflow-hidden ${
                        isActive
                          ? 'border-[#1d4698] bg-[#edf3ff] text-[#1d4698] font-semibold dark:border-blue-400 dark:bg-[#19273c] dark:text-white'
                          : 'border-transparent text-[#5a6065] hover:bg-[#edf3ff]/70 hover:text-[#1a1c1b] font-medium dark:text-slate-400 dark:hover:bg-[#19273c]/60 dark:hover:text-white'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span
                        className={`whitespace-nowrap transition-opacity duration-150 ${
                          isExpanded ? 'opacity-100' : 'opacity-0 pointer-events-none'
                        }`}
                      >
                        {item.label}
                      </span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </div>

      {/* Footer & Sign out */}
      <div className="border-t border-[#dbe4f1] p-3 dark:border-[#28384e]">
        {footerExtra?.(isExpanded)}
        <button
          type="button"
          onClick={onLogout}
          title={!isExpanded ? 'Sign out' : undefined}
          className="flex w-full items-center gap-3 overflow-hidden rounded border border-[#dbe4f1] bg-white px-3.5 py-2 text-xs font-medium text-[#5a6065] hover:border-[#c8c8c2] hover:text-[#9b2c2c] dark:border-[#28384e] dark:bg-[#101a2b] dark:text-slate-300 dark:hover:text-rose-400 transition-colors"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          <span
            className={`whitespace-nowrap transition-opacity duration-150 ${
              isExpanded ? 'opacity-100' : 'opacity-0 pointer-events-none'
            }`}
          >
            Sign out
          </span>
        </button>
      </div>
    </aside>
  );
}
