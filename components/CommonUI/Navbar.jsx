"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Analytics01Icon,
  BankIcon,
  ChevronDownIcon,
  DashboardSquare02Icon,
  InstagramIcon,
  Loading03Icon,
  Logout01Icon,
  PackageIcon,
  Settings02Icon,
  ShoppingBag02Icon,
  Store01Icon,
} from "@hugeicons/core-free-icons";
import { createClient } from "@/utils/SupabaseClient";

const NAV_LINKS = [
  { label: "Overview", href: "/dashboard", icon: DashboardSquare02Icon, exact: true },
  { label: "Analytics", href: "/dashboard/analytics", icon: Analytics01Icon, exact: false },
  { label: "Products", href: "/dashboard/products", icon: PackageIcon, exact: false },
  { label: "Orders", href: "/dashboard/orders", icon: ShoppingBag02Icon, exact: false },
  { label: "Payouts", href: "/dashboard/payouts", icon: BankIcon, exact: false },
  { label: "Channels", href: "/dashboard/channels/instagram", icon: InstagramIcon, exact: false },
];

function UserAvatarIcon({ className = "w-7 h-7" }) {
  return (
    <svg
      viewBox="0 0 32 32"
      aria-hidden="true"
      className={className}
    >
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
}) {
  const pathname = usePathname();
  const [accountOpen, setAccountOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const desktopMenuRef = useRef(null);
  const mobileMenuRef = useRef(null);

  const displayName = sellerName?.trim() || "Seller";

  const isActive = (link) => {
    if (link.href === "/dashboard/payouts") {
      return (
        pathname === "/dashboard/payouts" ||
        pathname.startsWith("/dashboard/payouts/") ||
        pathname === "/dashboard/payments" ||
        pathname.startsWith("/dashboard/payments/")
      );
    }
    if (link.href === "/dashboard/channels/instagram") {
      return pathname.startsWith("/dashboard/channels");
    }
    if (link.exact) return pathname === link.href;
    return pathname === link.href || pathname.startsWith(`${link.href}/`);
  };

  useEffect(() => {
    if (!accountOpen) return;
    const handleClickOutside = (event) => {
      const target = event.target;
      const inDesktop = desktopMenuRef.current?.contains(target);
      const inMobile = mobileMenuRef.current?.contains(target);
      if (!inDesktop && !inMobile) {
        setAccountOpen(false);
      }
    };
    const handleEscape = (event) => {
      if (event.key === "Escape") setAccountOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [accountOpen]);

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

  const renderMenuItems = () => (
    <div
      role="menu"
      className="ui-popover p-1.5 flex flex-col gap-0.5 text-[13px]"
    >
      <Link
        href="/dashboard/settings"
        role="menuitem"
        onClick={() => setAccountOpen(false)}
        className="flex items-center gap-2 h-8 px-2.5 rounded-[8px] text-[#1D1D1F] hover:bg-[#F5F5F7] transition-colors font-medium"
      >
        <HugeiconsIcon icon={Settings02Icon} size={14} strokeWidth={1.75} className="text-[#6E6E73]" />
        <span>Settings</span>
      </Link>

      <a
        href="https://metricmart.in"
        target="_blank"
        rel="noopener noreferrer"
        role="menuitem"
        onClick={() => setAccountOpen(false)}
        className="flex items-center gap-2 h-8 px-2.5 rounded-[8px] text-[#1D1D1F] hover:bg-[#F5F5F7] transition-colors font-medium"
      >
        <HugeiconsIcon icon={Store01Icon} size={14} strokeWidth={1.75} className="text-[#6E6E73]" />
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

  return (
    <>
      {/* Desktop Left Sidebar (220px fixed, #F5F5F7, 1px right border #E5E5EA) */}
      <aside className="hidden md:flex flex-col justify-between w-[220px] shrink-0 h-dvh sticky top-0 bg-[#F5F5F7] border-r border-[#E5E5EA] px-2.5 py-4">
        <div className="flex flex-col gap-5">
          {/* Trimmed MetricMart wordmark (zero wasted vertical padding) */}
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

          {/* Primary Navigation (6 clean links) */}
          <nav aria-label="Main navigation" className="flex flex-col space-y-0.5">
            {NAV_LINKS.map((item) => {
              const active = isActive(item);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-2 px-2.5 h-8 rounded-[10px] text-[13px] font-medium transition-colors ${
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
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Unified Bottom Account Menu */}
        <div ref={desktopMenuRef} className="relative pt-2.5 border-t border-[#E5E5EA]">
          {accountOpen && (
            <div className="absolute bottom-full left-0 right-0 mb-1.5 z-50 ui-animate-dropdown origin-bottom">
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

      {/* Mobile Top Bar (< 768px) */}
      <header className="fixed z-40 top-0 left-0 right-0 h-14 px-4 flex items-center justify-between bg-white border-b border-[#E5E5EA] md:hidden">
        <Link
          href="/dashboard"
          aria-label="MetricMart Sellers home"
          className="inline-flex items-center"
        >
          <Image
            src="/LOGO_MAIN_TRIM.png"
            alt="MetricMart"
            width={921}
            height={127}
            priority
            unoptimized
            className="h-[20px] w-auto object-contain"
          />
        </Link>

        <div ref={mobileMenuRef} className="relative">
          <button
            type="button"
            onClick={() => setAccountOpen((open) => !open)}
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
            <div className="absolute right-0 top-11 w-52 z-50 ui-animate-dropdown origin-top-right">
              {renderMenuItems()}
            </div>
          )}
        </div>
      </header>

      {/* Mobile Bottom Tab Bar (< 768px) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed z-40 bottom-0 left-0 right-0 md:hidden bg-white border-t border-[#E5E5EA] px-1 pt-1 pb-[max(0.375rem,env(safe-area-inset-bottom))]"
      >
        <div className="grid grid-cols-6">
          {NAV_LINKS.map((item) => {
            const active = isActive(item);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center min-h-[44px] gap-0.5 rounded-[8px] transition-colors ${
                  active ? "text-[#0071E3]" : "text-[#6E6E73]"
                }`}
              >
                <HugeiconsIcon
                  icon={item.icon}
                  size={17}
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
