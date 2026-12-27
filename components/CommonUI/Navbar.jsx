"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  BankIcon,
  Cancel01Icon,
  ChevronDownIcon,
  DashboardSquare02Icon,
  CustomerSupportIcon,
  HelpCircleIcon,
  InstagramIcon,
  Loading03Icon,
  Logout01Icon,
  Menu01Icon,
  PackageIcon,
  Settings02Icon,
  ShoppingBag02Icon,
  Store01Icon,
  UserIcon,
} from "@hugeicons/core-free-icons";
import { createClient } from "@/utils/SupabaseClient";
import { getStorefrontUrl } from "@/lib/seller/username";

function buildSidebarGroups(instagramConnected) {
  return [
    {
      key: "overview",
      label: "Overview",
      href: "/dashboard",
      icon: DashboardSquare02Icon,
      match: (pathname) => pathname === "/dashboard",
    },
    {
      key: "products",
      label: "Products",
      href: "/dashboard/products",
      icon: PackageIcon,
      match: (pathname) =>
        pathname === "/dashboard/products" ||
        pathname.startsWith("/dashboard/products/"),
      children: [
        { label: "All Products", href: "/dashboard/products", exact: true },
        { label: "Add Product", href: "/dashboard/products/new", exact: true },
        { label: "Drafts", href: "/dashboard/products?status=draft" },
      ],
    },
    {
      key: "orders",
      label: "Orders",
      href: "/dashboard/orders",
      icon: ShoppingBag02Icon,
      match: (pathname) =>
        pathname === "/dashboard/orders" ||
        pathname.startsWith("/dashboard/orders/") ||
        pathname === "/dashboard/analytics" ||
        pathname.startsWith("/dashboard/analytics/"),
      children: [
        { label: "All Orders", href: "/dashboard/orders", exact: true },
        { label: "Sales Analytics", href: "/dashboard/analytics", exact: true },
      ],
    },
    {
      key: "payouts",
      label: "Payouts",
      href: "/dashboard/payouts",
      icon: BankIcon,
      match: (pathname) =>
        pathname === "/dashboard/payouts" ||
        pathname.startsWith("/dashboard/payouts/") ||
        pathname === "/dashboard/payments" ||
        pathname.startsWith("/dashboard/payments/"),
      children: [
        { label: "Balance & Withdraw", href: "/dashboard/payouts", exact: true },
        {
          label: "Bank Account",
          href: "/dashboard/payouts/bank-account",
          exact: true,
        },
      ],
    },
    {
      key: "channels",
      label: "Channels",
      href: "/dashboard/channels/instagram",
      icon: InstagramIcon,
      match: (pathname) => pathname.startsWith("/dashboard/channels"),
      // Only show Instagram sub-pages when an Instagram account is actually connected
      ...(instagramConnected
        ? {
            children: [
              {
                label: "Automations",
                href: "/dashboard/channels/instagram",
                exact: true,
              },
              {
                label: "Analytics",
                href: "/dashboard/channels/instagram/analytics",
                exact: true,
              },
              {
                label: "Messages",
                href: "/dashboard/channels/instagram/messages",
                exact: true,
              },
              {
                label: "Comments",
                href: "/dashboard/channels/instagram/comments",
                exact: true,
              },
              {
                label: "Reels",
                href: "/dashboard/channels/instagram/reels",
                exact: true,
              },
            ],
          }
        : {}),
    },
  ];
}

// Exact 5 primary actions on the mobile bottom bar
const MOBILE_BOTTOM_LINKS = [
  {
    label: "Overview",
    href: "/dashboard",
    icon: DashboardSquare02Icon,
    match: (pathname) => pathname === "/dashboard",
  },
  {
    label: "Products",
    href: "/dashboard/products",
    icon: PackageIcon,
    match: (pathname) =>
      pathname === "/dashboard/products" ||
      pathname.startsWith("/dashboard/products/"),
  },
  {
    label: "Orders",
    href: "/dashboard/orders",
    icon: ShoppingBag02Icon,
    match: (pathname) =>
      pathname === "/dashboard/orders" ||
      pathname.startsWith("/dashboard/orders/"),
  },
  {
    label: "Payouts",
    href: "/dashboard/payouts",
    icon: BankIcon,
    match: (pathname) =>
      pathname === "/dashboard/payouts" ||
      pathname.startsWith("/dashboard/payouts/") ||
      pathname === "/dashboard/payments" ||
      pathname.startsWith("/dashboard/payments/"),
  },
  {
    label: "Channels",
    href: "/dashboard/channels/instagram",
    icon: InstagramIcon,
    match: (pathname) => pathname.startsWith("/dashboard/channels"),
  },
];

function UserAvatarIcon({ className = "w-7 h-7" }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={className}>
      <circle cx="16" cy="16" r="16" fill="#9CA3AF" />
      <circle cx="16" cy="12.2" r="5.2" fill="#FFFFFF" />
      <path
        d="M6.4 26.2c2.1-4.1 5.6-6.2 9.6-6.2s7.5 2.1 9.6 6.2a12.8 12.8 0 0 1-19.2 0Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

export default function Navbar({
  sellerName = "Seller",
  sellerEmail = "",
  storeHandle = "",
  instagramConnected = false,
}) {
  const pathname = usePathname();
  const storefrontUrl = getStorefrontUrl(storeHandle);
  const sidebarGroups = buildSidebarGroups(instagramConnected);
  const [accountOpen, setAccountOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [expanded, setExpanded] = useState(() => {
    const initial = {};
    for (const group of buildSidebarGroups(instagramConnected)) {
      if (group.children && group.match(pathname)) {
        initial[group.key] = true;
      }
    }
    return initial;
  });

  const desktopMenuRef = useRef(null);
  const mobileMenuRef = useRef(null);

  const displayName = sellerName?.trim() || "Seller";

  const toggleGroup = (key) => {
    setExpanded((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  useEffect(() => {
    if (!accountOpen && !drawerOpen) return;
    const handleClickOutside = (event) => {
      if (!accountOpen) return;
      const target = event.target;
      const inDesktop = desktopMenuRef.current?.contains(target);
      const inMobile = mobileMenuRef.current?.contains(target);
      if (!inDesktop && !inMobile) {
        setAccountOpen(false);
      }
    };
    const handleEscape = (event) => {
      if (event.key === "Escape") {
        setAccountOpen(false);
        setDrawerOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [accountOpen, drawerOpen]);

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      await fetch("/logout", { method: "POST" });
    } finally {
      window.location.assign("/login");
    }
  };

  const closeMenus = () => {
    setAccountOpen(false);
    setDrawerOpen(false);
  };

  const renderMenuItems = () => (
    <div
      role="menu"
      className="ui-popover p-1.5 flex flex-col gap-0.5 text-[13px]"
    >
      <Link
        href="/dashboard/profile"
        role="menuitem"
        onClick={closeMenus}
        className="flex items-center gap-2 h-8 px-2.5 rounded-[8px] text-[#1D1D1F] hover:bg-[#F5F5F7] transition-colors font-medium"
      >
        <HugeiconsIcon
          icon={UserIcon}
          size={14}
          strokeWidth={1.75}
          className="text-[#6E6E73]"
        />
        <span>Profile</span>
      </Link>

      <Link
        href="/dashboard/settings"
        role="menuitem"
        onClick={closeMenus}
        className="flex items-center gap-2 h-8 px-2.5 rounded-[8px] text-[#1D1D1F] hover:bg-[#F5F5F7] transition-colors font-medium"
      >
        <HugeiconsIcon
          icon={Settings02Icon}
          size={14}
          strokeWidth={1.75}
          className="text-[#6E6E73]"
        />
        <span>Settings</span>
      </Link>

      <div className="my-1 border-t border-[#E5E5EA]" />

      <Link
        href="/dashboard/help"
        role="menuitem"
        onClick={closeMenus}
        className="flex items-center gap-2 h-8 px-2.5 rounded-[8px] text-[#1D1D1F] hover:bg-[#F5F5F7] transition-colors font-medium"
      >
        <HugeiconsIcon
          icon={HelpCircleIcon}
          size={14}
          strokeWidth={1.75}
          className="text-[#6E6E73]"
        />
        <span>Help Center</span>
      </Link>

      <Link
        href="/dashboard/support"
        role="menuitem"
        onClick={closeMenus}
        className="flex items-center gap-2 h-8 px-2.5 rounded-[8px] text-[#1D1D1F] hover:bg-[#F5F5F7] transition-colors font-medium"
      >
        <HugeiconsIcon
          icon={CustomerSupportIcon}
          size={14}
          strokeWidth={1.75}
          className="text-[#6E6E73]"
        />
        <span>Support</span>
      </Link>

      <a
        href={storefrontUrl}
        target="_blank"
        rel="noopener noreferrer"
        role="menuitem"
        onClick={closeMenus}
        className="flex items-center gap-2 h-8 px-2.5 rounded-[8px] text-[#1D1D1F] hover:bg-[#F5F5F7] transition-colors font-medium"
      >
        <HugeiconsIcon
          icon={Store01Icon}
          size={14}
          strokeWidth={1.75}
          className="text-[#6E6E73]"
        />
        <span>View Storefront</span>
      </a>

      <div className="my-1 border-t border-[#E5E5EA]" />

      <button
        type="button"
        role="menuitem"
        disabled={signingOut}
        onClick={handleSignOut}
        className="flex items-center gap-2 h-8 px-2.5 rounded-[8px] text-[#D70015] hover:bg-[#FFF2F1] transition-colors font-medium text-left cursor-pointer disabled:opacity-50"
      >
        <HugeiconsIcon
          icon={signingOut ? Loading03Icon : Logout01Icon}
          size={14}
          strokeWidth={1.75}
          className={signingOut ? "animate-spin" : ""}
        />
        <span>{signingOut ? "Signing out…" : "Sign Out"}</span>
      </button>
    </div>
  );

  const renderSidebarNav = (onNavigate) => (
    <nav aria-label="Main navigation" className="flex flex-col space-y-1.5">
      {sidebarGroups.map((item) => {
        const active = item.match(pathname);
        const hasChildren = Array.isArray(item.children) && item.children.length > 0;
        const isOpen = hasChildren && (expanded[item.key] ?? active);

        if (!hasChildren) {
          return (
            <Link
              key={item.key}
              href={item.href}
              onClick={onNavigate}
              className={`flex items-center gap-2.5 px-2.5 h-8.5 rounded-[10px] text-[13px] font-medium transition-colors ${
                active
                  ? "bg-[#EBF3FE] text-[#1D1D1F]"
                  : "text-[#515154] hover:bg-[#ECECF1] hover:text-[#1D1D1F]"
              }`}
            >
              <HugeiconsIcon
                icon={item.icon}
                size={15}
                strokeWidth={active ? 2 : 1.75}
                className={active ? "text-[#0071E3] shrink-0" : "text-[#6E6E73] shrink-0"}
              />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        }

        return (
          <div key={item.key} className="space-y-0.5">
            <button
              type="button"
              onClick={() => toggleGroup(item.key)}
              aria-expanded={isOpen}
              className={`w-full flex items-center justify-between gap-2 px-2.5 h-8.5 rounded-[10px] text-[13px] font-medium transition-colors border-0 cursor-pointer text-left ${
                active
                  ? "bg-[#EBF3FE] text-[#1D1D1F]"
                  : "text-[#515154] hover:bg-[#ECECF1] hover:text-[#1D1D1F]"
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <HugeiconsIcon
                  icon={item.icon}
                  size={15}
                  strokeWidth={active ? 2 : 1.75}
                  className={active ? "text-[#0071E3] shrink-0" : "text-[#6E6E73] shrink-0"}
                />
                <span className="truncate">{item.label}</span>
              </span>
              <HugeiconsIcon
                icon={ChevronDownIcon}
                size={13}
                strokeWidth={2}
                className={`text-[#6E6E73] shrink-0 transition-transform duration-150 ${
                  isOpen ? "rotate-180 text-[#3A3A3C]" : ""
                }`}
              />
            </button>

            {isOpen && (
              <div className="ml-[19px] pl-3 border-l border-[#D8D8DE] py-0.5 space-y-0.5">
                {item.children.map((child) => {
                  const childActive = Boolean(child.exact && pathname === child.href);
                  return (
                    <Link
                      key={child.href}
                      href={child.href}
                      onClick={onNavigate}
                      className={`flex items-center h-7.5 px-2.5 rounded-[8px] text-[12.5px] font-medium transition-colors truncate ${
                        childActive
                          ? "bg-white text-[#0071E3] shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
                          : "text-[#515154] hover:bg-[#ECECF1] hover:text-[#1D1D1F]"
                      }`}
                    >
                      {child.label}
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </nav>
  );

  return (
    <>
      {/* Desktop Left Sidebar: fixed top logo, scrollable middle menu, fixed bottom email */}
      <aside className="hidden md:flex flex-col w-[236px] shrink-0 h-dvh sticky top-0 z-40 bg-[#F5F5F7] border-r border-[#E5E5EA] overflow-hidden">
        {/* 1. Pinned Top Logo */}
        <div className="shrink-0 px-3 pt-4 pb-3">
          <Link
            href="/dashboard"
            aria-label="MetricMart Sellers home"
            className="px-2.5 pt-0.5 flex items-center"
          >
            <Image
              src="/LOGO_MAIN_TRIM.png"
              alt="MetricMart"
              width={921}
              height={127}
              priority
              unoptimized
              className="h-[22px] w-auto max-w-full object-contain"
            />
          </Link>
        </div>

        {/* 2. Scrollable Middle Navigation */}
        <div className="flex-1 min-h-0 overflow-y-auto px-3 py-1">
          {renderSidebarNav(undefined)}
        </div>

        {/* 3. Pinned Bottom Account / Email Section */}
        <div ref={desktopMenuRef} className="relative shrink-0 px-3 pt-2.5 pb-3 border-t border-[#E5E5EA] bg-[#F5F5F7]">
          {accountOpen && (
            <div className="absolute bottom-full left-3 right-3 mb-2 z-[60] ui-animate-dropdown origin-bottom">
              {renderMenuItems()}
            </div>
          )}

          <button
            type="button"
            onClick={() => setAccountOpen((open) => !open)}
            aria-expanded={accountOpen}
            aria-haspopup="menu"
            className="w-full flex items-center gap-2.5 px-2 py-1.5 rounded-[10px] hover:bg-[#ECECF1] transition-colors text-left cursor-pointer"
          >
            <UserAvatarIcon className="w-7 h-7 shrink-0" />
            <span className="min-w-0 flex-1">
              <span className="block text-[12.5px] font-medium text-[#1D1D1F] truncate leading-tight">
                {displayName}
              </span>
              {sellerEmail && (
                <span className="block text-[11px] text-[#6E6E73] truncate leading-tight mt-0.5">
                  {sellerEmail}
                </span>
              )}
            </span>
            <HugeiconsIcon
              icon={ChevronDownIcon}
              size={13}
              className="text-[#86868B] shrink-0"
            />
          </button>
        </div>
      </aside>

      {/* Mobile Top Bar (z-50: strictly above sidebar z-40, bottom bar z-30, main z-0) */}
      <header className="fixed z-50 top-0 left-0 right-0 h-14 px-3.5 flex items-center justify-between bg-white border-b border-[#E5E5EA] md:hidden">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => {
              setAccountOpen(false);
              setDrawerOpen((open) => !open);
            }}
            aria-label={drawerOpen ? "Close menu" : "Open menu"}
            aria-expanded={drawerOpen}
            aria-controls="mobile-sidebar-drawer"
            className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] text-[#1D1D1F] hover:bg-[#F2F2F7] border-0 outline-none focus-visible:outline-2 focus-visible:outline-[#0071E3] focus-visible:outline-offset-1 cursor-pointer transition-colors shrink-0"
          >
            <HugeiconsIcon
              icon={drawerOpen ? Cancel01Icon : Menu01Icon}
              size={19}
              strokeWidth={2}
            />
          </button>

          <Link
            href="/dashboard"
            aria-label="MetricMart Sellers home"
            onClick={() => setDrawerOpen(false)}
            className="inline-flex items-center shrink-0"
          >
            <Image
              src="/LOGO_MAIN_TRIM.png"
              alt="MetricMart"
              width={921}
              height={127}
              priority
              unoptimized
              className="h-[19px] w-auto object-contain"
            />
          </Link>
        </div>

        <div ref={mobileMenuRef} className="relative shrink-0">
          <button
            type="button"
            onClick={() => {
              setDrawerOpen(false);
              setAccountOpen((open) => !open);
            }}
            aria-label="Open account menu"
            aria-expanded={accountOpen}
            aria-haspopup="menu"
            className="h-9 pl-1 pr-2 rounded-full bg-[#F2F2F7] hover:bg-[#E5E5EA] flex items-center gap-1 border-0 outline-none focus-visible:outline-2 focus-visible:outline-[#0071E3] focus-visible:outline-offset-1 cursor-pointer transition-colors"
          >
            <UserAvatarIcon className="w-7 h-7 shrink-0" />
            <HugeiconsIcon
              icon={ChevronDownIcon}
              size={13}
              strokeWidth={2.2}
              className={`text-[#6E6E73] shrink-0 transition-transform ${
                accountOpen ? "rotate-180 text-[#1D1D1F]" : ""
              }`}
            />
          </button>

          {accountOpen && (
            <div className="absolute right-0 top-11 w-52 z-[60] ui-animate-dropdown origin-top-right">
              {renderMenuItems()}
            </div>
          )}
        </div>
      </header>

      {/* Mobile Slide-Over Sidebar Drawer (z-40) */}
      {drawerOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div
            aria-hidden="true"
            onClick={() => setDrawerOpen(false)}
            className="fixed inset-x-0 top-14 bottom-0 z-[39] bg-black/25 ui-animate-fade"
          />
          <aside
            id="mobile-sidebar-drawer"
            aria-label="Sidebar menu"
            className="fixed top-14 bottom-0 left-0 z-40 w-[268px] max-w-[82vw] bg-[#F5F5F7] border-r border-[#E5E5EA] flex flex-col overflow-hidden shadow-[4px_0_24px_rgba(0,0,0,0.08)]"
          >
            <div className="flex-1 min-h-0 overflow-y-auto px-3 py-4">
              {renderSidebarNav(() => setDrawerOpen(false))}
            </div>

            <div className="shrink-0 px-3 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))] border-t border-[#E5E5EA] bg-[#F5F5F7] space-y-2.5">
              <Link
                href="/dashboard/profile"
                onClick={() => setDrawerOpen(false)}
                className="flex items-center gap-2.5 px-2 py-1.5 rounded-[10px] hover:bg-[#ECECF1] transition-colors"
              >
                <UserAvatarIcon className="w-7 h-7 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="text-[12.5px] font-medium text-[#1D1D1F] truncate leading-tight">
                    {displayName}
                  </p>
                  {sellerEmail && (
                    <p className="text-[11px] text-[#6E6E73] truncate leading-tight mt-0.5">
                      {sellerEmail}
                    </p>
                  )}
                </div>
              </Link>
              <div className="grid grid-cols-2 gap-1.5">
                <Link
                  href="/dashboard/help"
                  onClick={() => setDrawerOpen(false)}
                  className="ui-btn-secondary h-8 text-[12px]"
                >
                  Help Center
                </Link>
                <Link
                  href="/dashboard/support"
                  onClick={() => setDrawerOpen(false)}
                  className="ui-btn-secondary h-8 text-[12px]"
                >
                  Support
                </Link>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Mobile Bottom Tab Bar (z-30) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed z-30 bottom-0 left-0 right-0 md:hidden bg-white border-t border-[#E5E5EA] px-1 pt-1 pb-[max(0.375rem,env(safe-area-inset-bottom))]"
      >
        <div className="grid grid-cols-5">
          {MOBILE_BOTTOM_LINKS.map((item) => {
            const active = item.match(pathname);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setDrawerOpen(false)}
                className={`flex flex-col items-center justify-center min-h-[44px] gap-0.5 rounded-[10px] transition-colors ${
                  active ? "text-[#0071E3]" : "text-[#6E6E73]"
                }`}
              >
                <HugeiconsIcon
                  icon={item.icon}
                  size={18}
                  strokeWidth={active ? 2 : 1.75}
                />
                <span className="text-[10px] font-medium leading-none truncate max-w-full px-0.5">
                  {item.label}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
