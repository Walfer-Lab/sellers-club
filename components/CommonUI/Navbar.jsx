"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/utils/SupabaseClient";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Analytics01Icon,
  ArrowDown01Icon,
  ArrowRight01Icon,
  ArrowUp01Icon,
  Home03Icon,
  Layers01Icon,
  Loading03Icon,
  Logout01Icon,
  MoneyBag02Icon,
  PackageIcon,
  PlusSignIcon,
  Search01Icon,
  Settings02Icon,
  SidebarLeftIcon,
  Store01Icon,
} from "@hugeicons/core-free-icons";

const MOBILE_NAV = [
  { label: "Home", path: "/dashboard", icon: Home03Icon },
  { label: "Products", path: "/dashboard/products", icon: PackageIcon },
  { label: "Analytics", path: "/dashboard/analytics", icon: Analytics01Icon },
  { label: "Payments", path: "/dashboard/payments", icon: MoneyBag02Icon },
  { label: "Settings", path: "/dashboard/settings", icon: Settings02Icon },
];

export default function Navbar({
  sellerName = "Sellers Club",
  sellerEmail = "",
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [catalogOpen, setCatalogOpen] = useState(true);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      await fetch("/logout", { method: "POST" });
    } finally {
      window.location.assign("/login");
    }
  };

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setCmdOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const displayName = sellerName?.trim() || "Sellers Club";
  const initial = displayName.charAt(0).toUpperCase() || "M";

  const isHomeActive = pathname === "/dashboard";
  const isProductsListActive =
    pathname === "/dashboard/products" ||
    pathname.startsWith("/dashboard/products/edit/");
  const isNewProductActive = pathname === "/dashboard/products/new";
  const isCatalogSection =
    isProductsListActive || isNewProductActive;
  const isPaymentsActive =
    pathname === "/dashboard/payments" ||
    pathname.startsWith("/dashboard/payments/");
  const isAnalyticsActive =
    pathname === "/dashboard/analytics" ||
    pathname.startsWith("/dashboard/analytics/");
  const isSettingsActive =
    pathname === "/dashboard/settings" ||
    pathname.startsWith("/dashboard/settings/");

  const handleCommandSearch = (e) => {
    e.preventDefault();
    const q = cmdQuery.trim();
    setCmdOpen(false);
    setCmdQuery("");
    router.push(
      q ? `/dashboard/products?q=${encodeURIComponent(q)}` : "/dashboard/products"
    );
  };

  const navItemClass = (active) =>
    `group flex items-center ${
      collapsed ? "justify-center px-2" : "gap-2.5 px-3"
    } py-2 rounded-xl text-[13px] font-general transition-all duration-150 ${
      active
        ? "bg-white text-neutral-950 font-semibold shadow-[0_1px_2px_rgba(0,0,0,0.06)] border border-gray-200/80"
        : "text-neutral-600 font-medium hover:bg-white/70 hover:text-neutral-950 border border-transparent"
    }`;

  return (
    <>
      {/* =========================================
          DESKTOP SIDEBAR (Reference Monochrome UI)
      ========================================= */}
      <aside
        className={`hidden lg:flex flex-col justify-between shrink-0 h-screen sticky top-0 bg-[#F7F7F8] py-4 px-3 transition-all duration-200 ${
          collapsed ? "w-[74px]" : "w-64"
        }`}
      >
        <div className="flex flex-col gap-3 min-h-0 overflow-y-auto scrollbar-none">
          {/* Brand + Collapse */}
          <div
            className={`flex items-center ${
              collapsed ? "justify-center" : "justify-between px-1.5"
            } h-9`}
          >
            {!collapsed && (
              <Link
                href="/dashboard"
                className="font-cabinet text-[22px] font-bold tracking-tight text-neutral-950"
              >
                metricmart
              </Link>
            )}
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-neutral-500 hover:text-neutral-900 hover:bg-white/80 transition-colors cursor-pointer"
            >
              <HugeiconsIcon icon={SidebarLeftIcon} size={17} strokeWidth={1.7} />
            </button>
          </div>

          {/* Store Workspace Card */}
          {!collapsed && (
            <Link
              href="/dashboard/settings"
              className="flex items-center justify-between gap-2 bg-white border border-gray-200/80 rounded-xl px-2.5 py-2 shadow-[0_1px_2px_rgba(0,0,0,0.02)] hover:border-gray-300 transition-colors"
            >
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-6 h-6 rounded-lg bg-neutral-100 border border-gray-200/70 flex items-center justify-center shrink-0 text-neutral-800">
                  <HugeiconsIcon icon={Store01Icon} size={14} strokeWidth={1.8} />
                </div>
                <span className="text-[13px] font-general font-semibold text-neutral-900 truncate">
                  {displayName}
                </span>
              </div>
              <HugeiconsIcon
                icon={ArrowDown01Icon}
                size={14}
                className="text-neutral-400 shrink-0"
              />
            </Link>
          )}

          {/* Quick Search Trigger */}
          <button
            type="button"
            onClick={() => setCmdOpen(true)}
            aria-label="Quick search products"
            className={`flex items-center ${
              collapsed ? "justify-center px-2" : "justify-between px-3"
            } py-2 rounded-xl bg-white border border-gray-200/80 text-[12px] font-general font-medium text-neutral-400 hover:border-gray-300 hover:text-neutral-600 transition-colors cursor-pointer`}
          >
            <span className="flex items-center gap-2">
              <HugeiconsIcon icon={Search01Icon} size={15} strokeWidth={1.8} />
              {!collapsed && <span>Search</span>}
            </span>
            {!collapsed && (
              <kbd className="px-1.5 py-0.5 rounded bg-neutral-100 border border-gray-200 text-[10px] font-semibold text-neutral-500">
                ⌘K
              </kbd>
            )}
          </button>

          {/* Menu Group */}
          <div className="flex flex-col gap-1 pt-1">
            {!collapsed && (
              <span className="px-2.5 pb-1 text-[11px] font-general font-medium text-neutral-400">
                Menu
              </span>
            )}

            <Link
              href="/dashboard"
              className={navItemClass(isHomeActive)}
              title="Home"
            >
              <HugeiconsIcon
                icon={Home03Icon}
                size={18}
                strokeWidth={isHomeActive ? 2 : 1.7}
              />
              {!collapsed && <span>Home</span>}
            </Link>

            {/* Catalog Accordion */}
            {collapsed ? (
              <Link
                href="/dashboard/products"
                className={navItemClass(isCatalogSection)}
                title="Products"
              >
                <HugeiconsIcon
                  icon={Layers01Icon}
                  size={18}
                  strokeWidth={isCatalogSection ? 2 : 1.7}
                />
              </Link>
            ) : (
              <div className="flex flex-col gap-0.5">
                <button
                  type="button"
                  onClick={() => setCatalogOpen((o) => !o)}
                  className="flex items-center justify-between px-3 py-2 rounded-xl text-[13px] font-general font-medium text-neutral-700 hover:bg-white/70 hover:text-neutral-950 transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <HugeiconsIcon
                      icon={Layers01Icon}
                      size={18}
                      strokeWidth={isCatalogSection ? 2 : 1.7}
                    />
                    <span>Catalog</span>
                  </span>
                  <HugeiconsIcon
                    icon={catalogOpen ? ArrowUp01Icon : ArrowDown01Icon}
                    size={14}
                    className="text-neutral-400"
                  />
                </button>

                {catalogOpen && (
                  <div className="ml-5 pl-2.5 border-l border-gray-200 flex flex-col gap-0.5 py-0.5">
                    <Link
                      href="/dashboard/products"
                      className={`px-3 py-1.5 rounded-xl text-[13px] font-general transition-all ${
                        isProductsListActive
                          ? "bg-white text-neutral-950 font-semibold shadow-[0_1px_2px_rgba(0,0,0,0.06)] border border-gray-200/80"
                          : "text-neutral-500 font-medium hover:text-neutral-950 hover:bg-white/60"
                      }`}
                    >
                      Products
                    </Link>
                    <Link
                      href="/dashboard/products/new"
                      className={`px-3 py-1.5 rounded-xl text-[13px] font-general transition-all ${
                        isNewProductActive
                          ? "bg-white text-neutral-950 font-semibold shadow-[0_1px_2px_rgba(0,0,0,0.06)] border border-gray-200/80"
                          : "text-neutral-500 font-medium hover:text-neutral-950 hover:bg-white/60"
                      }`}
                    >
                      Add Product
                    </Link>
                  </div>
                )}
              </div>
            )}

            <Link
              href="/dashboard/payments"
              className={navItemClass(isPaymentsActive)}
              title="Finances & Payouts"
            >
              <HugeiconsIcon
                icon={MoneyBag02Icon}
                size={18}
                strokeWidth={isPaymentsActive ? 2 : 1.7}
              />
              {!collapsed && <span>Finances</span>}
            </Link>

            <Link
              href="/dashboard/analytics"
              className={navItemClass(isAnalyticsActive)}
              title="Analytics"
            >
              <HugeiconsIcon
                icon={Analytics01Icon}
                size={18}
                strokeWidth={isAnalyticsActive ? 2 : 1.7}
              />
              {!collapsed && <span>Analytics</span>}
            </Link>
          </div>

          {/* Sales Channels */}
          {!collapsed && (
            <div className="flex flex-col gap-1 pt-2 border-t border-gray-200/70">
              <span className="px-2.5 pb-1 text-[11px] font-general font-medium text-neutral-400">
                Sales Channels
              </span>
              <a
                href="https://metricmart.in"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between px-3 py-2 rounded-xl text-[13px] font-general font-medium text-neutral-600 hover:bg-white/70 hover:text-neutral-950 transition-colors"
              >
                <span className="flex items-center gap-2.5">
                  <HugeiconsIcon icon={Store01Icon} size={17} strokeWidth={1.7} />
                  <span>Online Store</span>
                </span>
                <HugeiconsIcon
                  icon={ArrowRight01Icon}
                  size={14}
                  className="text-neutral-400"
                />
              </a>
            </div>
          )}
        </div>

        {/* Bottom Profile + Settings + Logout */}
        <div className="flex flex-col gap-1 pt-3 border-t border-gray-200/80">
          {!collapsed && (
            <Link
              href="/dashboard/settings"
              className="flex items-center gap-2.5 bg-white border border-gray-200/80 rounded-xl px-2.5 py-2 mb-1.5 hover:border-gray-300 transition-colors"
            >
              <div className="w-8 h-8 rounded-full bg-neutral-950 text-white font-cabinet font-bold text-xs flex items-center justify-center shrink-0">
                {initial}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[12px] font-general font-semibold text-neutral-900 truncate">
                  {displayName}
                </p>
                {sellerEmail && (
                  <p className="text-[11px] font-general font-medium text-neutral-400 truncate">
                    {sellerEmail}
                  </p>
                )}
              </div>
            </Link>
          )}

          <Link
            href="/dashboard/settings"
            className={navItemClass(isSettingsActive)}
            title="Settings"
          >
            <HugeiconsIcon
              icon={Settings02Icon}
              size={18}
              strokeWidth={isSettingsActive ? 2 : 1.7}
            />
            {!collapsed && <span>Settings</span>}
          </Link>

          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className={`flex items-center ${
              collapsed ? "justify-center px-2" : "gap-2.5 px-3"
            } py-2 rounded-xl text-[13px] font-general font-medium text-neutral-600 hover:bg-red-50 hover:text-red-600 transition-colors cursor-pointer disabled:opacity-50`}
            title="Log out"
          >
            <HugeiconsIcon
              icon={loggingOut ? Loading03Icon : Logout01Icon}
              size={18}
              strokeWidth={1.7}
              className={loggingOut ? "animate-spin" : ""}
            />
            {!collapsed && <span>{loggingOut ? "Logging out…" : "Log out"}</span>}
          </button>
        </div>
      </aside>

      {/* =========================================
          MOBILE TOP BAR
      ========================================= */}
      <header className="fixed z-40 top-0 left-0 right-0 h-14 px-4 flex items-center justify-between bg-white/90 backdrop-blur-md border-b border-gray-200/80 lg:hidden">
        <Link
          href="/dashboard"
          className="font-cabinet text-xl font-bold tracking-tight text-neutral-950"
        >
          metricmart
        </Link>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setCmdOpen(true)}
            aria-label="Search products"
            className="w-8 h-8 rounded-full border border-gray-200 bg-neutral-50 flex items-center justify-center text-neutral-700"
          >
            <HugeiconsIcon icon={Search01Icon} size={16} />
          </button>
          <Link
            href="/dashboard/products/new"
            aria-label="Add product"
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-neutral-950 text-white text-xs font-general font-semibold"
          >
            <HugeiconsIcon icon={PlusSignIcon} size={14} strokeWidth={2} />
            <span>Add</span>
          </Link>
        </div>
      </header>

      {/* =========================================
          MOBILE BOTTOM NAV
      ========================================= */}
      <nav className="fixed z-40 bottom-0 left-0 right-0 lg:hidden flex items-center justify-around bg-white/95 backdrop-blur-md border-t border-gray-200/80 px-1 py-1.5">
        {MOBILE_NAV.map(({ label, path, icon }) => {
          const active =
            path === "/dashboard"
              ? pathname === "/dashboard"
              : pathname === path || pathname.startsWith(`${path}/`);

          return (
            <Link
              key={label}
              href={path}
              className={`flex flex-col items-center gap-1 px-2.5 py-1 rounded-xl transition-colors ${
                active ? "text-neutral-950" : "text-neutral-400"
              }`}
            >
              <HugeiconsIcon
                icon={icon}
                size={20}
                strokeWidth={active ? 2.1 : 1.6}
              />
              <span
                className={`text-[10px] font-general ${
                  active ? "font-semibold" : "font-medium"
                }`}
              >
                {label}
              </span>
            </Link>
          );
        })}
      </nav>

      {/* =========================================
          COMMAND PALETTE / QUICK SEARCH MODAL (⌘K)
      ========================================= */}
      {cmdOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/30 backdrop-blur-xs flex items-start justify-center pt-20 px-4"
          onClick={() => setCmdOpen(false)}
        >
          <div
            className="w-full max-w-md bg-white rounded-2xl border border-gray-200 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <form
              onSubmit={handleCommandSearch}
              className="flex items-center gap-2.5 px-4 py-3 border-b border-gray-100"
            >
              <HugeiconsIcon
                icon={Search01Icon}
                size={18}
                className="text-neutral-400 shrink-0"
              />
              <input
                type="text"
                autoFocus
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                placeholder="Search products or press Enter..."
                className="w-full text-sm font-general font-medium text-neutral-900 placeholder:text-neutral-400 outline-none bg-transparent"
              />
              <button
                type="button"
                onClick={() => setCmdOpen(false)}
                className="text-[11px] font-general font-semibold text-neutral-400 px-1.5 py-0.5 rounded border border-gray-200"
              >
                ESC
              </button>
            </form>
            <div className="p-2 flex flex-col gap-0.5 text-xs font-general font-medium text-neutral-700">
              <button
                type="button"
                onClick={() => {
                  setCmdOpen(false);
                  router.push("/dashboard/products/new");
                }}
                className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-neutral-100 text-left cursor-pointer"
              >
                <HugeiconsIcon icon={PlusSignIcon} size={15} />
                <span>Add new ZIP product</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setCmdOpen(false);
                  router.push("/dashboard/products");
                }}
                className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-neutral-100 text-left cursor-pointer"
              >
                <HugeiconsIcon icon={PackageIcon} size={15} />
                <span>View all products</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setCmdOpen(false);
                  router.push("/dashboard/payments");
                }}
                className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-neutral-100 text-left cursor-pointer"
              >
                <HugeiconsIcon icon={MoneyBag02Icon} size={15} />
                <span>Finances &amp; withdrawals</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
