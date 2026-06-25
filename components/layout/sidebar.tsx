'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { 
  LayoutDashboard, 
  Receipt, 
  Users, 
  Gift, 
  BarChart3, 
  Settings, 
  ChevronLeft, 
  ChevronRight, 
  Menu, 
  X,
  CreditCard
} from 'lucide-react';
import { cn } from '@/lib/utils';

// Tailwind Merge Helper
export function cnClass(...inputs: any[]) {
  return cn(inputs);
}

const navItems = [
  { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { name: 'Transactions', href: '/transactions', icon: Receipt },
  { name: 'Customers', href: '/customers', icon: Users },
  { name: 'Loyalty Program', href: '/loyalty', icon: Gift },
  { name: 'Reports', href: '/reports', icon: BarChart3 },
  { name: 'Settings', href: '/settings', icon: Settings },
];

interface SidebarProps {
  onMobileClose?: () => void;
  isMobileOpen?: boolean;
}

export default function Sidebar({ onMobileClose, isMobileOpen = false }: SidebarProps) {
  const pathname = usePathname();
  const [isCollapsed, setIsCollapsed] = useState(false);

  const sidebarContent = (
    <div className="flex flex-col h-full bg-surface-container-lowest border-r border-border-light shadow-soft transition-all-custom">
      {/* Brand Header */}
      <div className="flex items-center justify-between h-16 px-4 border-b border-border-light">
        <Link href="/" className="flex items-center gap-2">
          <div className="bg-primary text-white p-1.5 rounded-md flex items-center justify-center">
            <CreditCard className="w-5 h-5" />
          </div>
          {!isCollapsed && (
            <span className="font-geist font-semibold text-lg tracking-tight text-on-surface">
              Stitch<span className="text-primary font-bold">Pay</span>
            </span>
          )}
        </Link>
        {isMobileOpen && onMobileClose && (
          <button onClick={onMobileClose} className="p-1 hover:bg-surface-container rounded-md md:hidden">
            <X className="w-5 h-5 text-on-surface-variant" />
          </button>
        )}
      </div>

      {/* Navigation Items */}
      <nav className="flex-1 px-3 py-4 space-y-1">
        {navItems.map((item) => {
          const isActive = pathname === item.href || pathname.startsWith(item.href + '/');
          const Icon = item.icon;

          return (
            <Link
              key={item.name}
              href={item.href}
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-all-custom group relative",
                isActive
                  ? "bg-primary text-white shadow-sm"
                  : "text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"
              )}
              onClick={onMobileClose}
            >
              <Icon className={cn("w-5 h-5 shrink-0", isActive ? "text-white" : "text-on-surface-variant group-hover:text-primary")} />
              {!isCollapsed && <span className="font-geist">{item.name}</span>}
              {isCollapsed && (
                <div className="absolute left-full ml-2 px-2 py-1 bg-on-surface text-white text-xs rounded opacity-0 group-hover:opacity-100 transition-opacity z-50 pointer-events-none whitespace-nowrap">
                  {item.name}
                </div>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Collapse Trigger (Desktop Only) */}
      <div className="hidden md:flex p-3 border-t border-border-light justify-end">
        <button
          onClick={() => setIsCollapsed(!isCollapsed)}
          className="p-1.5 hover:bg-surface-container rounded-md text-on-surface-variant hover:text-on-surface cursor-pointer"
        >
          {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <div className={cn(
        "hidden md:block h-screen sticky top-0 shrink-0 z-20",
        isCollapsed ? "w-16" : "w-64"
      )}>
        {sidebarContent}
      </div>

      {/* Mobile Drawer Backdrop */}
      {isMobileOpen && (
        <div 
          className="md:hidden fixed inset-0 bg-black/40 z-40"
          onClick={onMobileClose}
        />
      )}

      {/* Mobile Drawer */}
      <div className={cn(
        "md:hidden fixed inset-y-0 left-0 w-64 z-50 transform transition-transform duration-300 ease-in-out",
        isMobileOpen ? "translate-x-0" : "-translate-x-full"
      )}>
        {sidebarContent}
      </div>
    </>
  );
}
