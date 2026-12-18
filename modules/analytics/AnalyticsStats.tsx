"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import {
  MoneyBag02Icon,
  ChartLineData02Icon,
  Calendar03Icon,
  ShoppingCart02Icon,
  Calculator01Icon,
  Target02Icon,
  ViewIcon,
  Package02Icon,
  FlashIcon,
} from "@hugeicons/core-free-icons";

const formatNumber = (n: number) =>
  n >= 1_000_000
    ? `${(n / 1_000_000).toFixed(1)}M`
    : n >= 1_000
      ? `${(n / 1_000).toFixed(1)}K`
      : n.toString();

const formatCurrency = (n: number) => `₹${formatNumber(n)}`;
const formatPercent = (n: number) => `${n}%`;

const StatCard = ({
  label,
  ICON,
  value,
}: {
  label: string;
  ICON: typeof MoneyBag02Icon;
  value: string;
}) => {
  return (
    <div className="flex flex-col bg-[#FAFAFA] border border-gray-200/80 p-4 rounded-2xl gap-2.5">
      <div className="flex items-center justify-between">
        <p className="text-[11px] text-neutral-500 font-general font-semibold uppercase tracking-wider">
          {label}
        </p>
        <HugeiconsIcon
          icon={ICON}
          size={17}
          strokeWidth={1.7}
          className="text-neutral-600"
        />
      </div>
      <p className="font-cabinet text-2xl text-neutral-950 font-bold tracking-tight">
        {value}
      </p>
    </div>
  );
};

export function EarningsCard({ value = 0 }: { value?: number }) {
  return (
    <StatCard label="Earnings" ICON={MoneyBag02Icon} value={formatCurrency(value)} />
  );
}

export function GrossSalesVolumeCard({ value = 0 }: { value?: number }) {
  return (
    <StatCard
      label="Gross Sales Volume"
      ICON={ChartLineData02Icon}
      value={formatCurrency(value)}
    />
  );
}

export function Last30DaysCard({ value = 0 }: { value?: number }) {
  return (
    <StatCard
      label="Last 30 Days"
      ICON={Calendar03Icon}
      value={formatCurrency(value)}
    />
  );
}

export function TotalSalesCard({ value = 0 }: { value?: number }) {
  return (
    <StatCard
      label="Total Sales"
      ICON={ShoppingCart02Icon}
      value={formatNumber(value)}
    />
  );
}

export function AverageOrderValueCard({ value = 0 }: { value?: number }) {
  return (
    <StatCard
      label="Avg Order Value"
      ICON={Calculator01Icon}
      value={formatCurrency(value)}
    />
  );
}

export function ConversionRateCard({ value = 0 }: { value?: number }) {
  return (
    <StatCard
      label="Conversion Rate"
      ICON={Target02Icon}
      value={formatPercent(value)}
    />
  );
}

export function TotalViewsCard({ value = 0 }: { value?: number }) {
  return (
    <StatCard label="Total Views" ICON={ViewIcon} value={formatNumber(value)} />
  );
}

export function TotalProductsCard({ value = 0 }: { value?: number }) {
  return (
    <StatCard
      label="Total Products"
      ICON={Package02Icon}
      value={formatNumber(value)}
    />
  );
}

export function LiveProductsCard({ value = 0 }: { value?: number }) {
  return (
    <StatCard label="Live Products" ICON={FlashIcon} value={formatNumber(value)} />
  );
}
