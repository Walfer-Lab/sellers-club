"use client";

const formatNumber = (n: number) =>
  n >= 1_000_000
    ? `${(n / 1_000_000).toFixed(1)}M`
    : n >= 1_000
      ? `${(n / 1_000).toFixed(1)}K`
      : n.toString();

const formatCurrency = (n: number) => `₹${formatNumber(n)}`;
const formatPercent = (n: number) => `${n}%`;

const StatCard = ({ label, value }: { label: string; value: string }) => (
  <div className="ui-card p-5">
    <p className="text-[13px] text-[#6E6E73]">{label}</p>
    <p className="text-[28px] font-semibold tracking-[-0.02em] text-[#1D1D1F] mt-1.5 tabular-nums">
      {value}
    </p>
  </div>
);

export function EarningsCard({ value = 0 }: { value?: number }) {
  return <StatCard label="Earnings" value={formatCurrency(value)} />;
}

export function GrossSalesVolumeCard({ value = 0 }: { value?: number }) {
  return <StatCard label="Gross Sales Volume" value={formatCurrency(value)} />;
}

export function Last30DaysCard({ value = 0 }: { value?: number }) {
  return <StatCard label="Last 30 Days" value={formatCurrency(value)} />;
}

export function TotalSalesCard({ value = 0 }: { value?: number }) {
  return <StatCard label="Total Sales" value={formatNumber(value)} />;
}

export function AverageOrderValueCard({ value = 0 }: { value?: number }) {
  return <StatCard label="Avg Order Value" value={formatCurrency(value)} />;
}

export function ConversionRateCard({ value = 0 }: { value?: number }) {
  return <StatCard label="Conversion Rate" value={formatPercent(value)} />;
}

export function TotalViewsCard({ value = 0 }: { value?: number }) {
  return <StatCard label="Total Views" value={formatNumber(value)} />;
}

export function TotalProductsCard({ value = 0 }: { value?: number }) {
  return <StatCard label="Total Products" value={formatNumber(value)} />;
}

export function LiveProductsCard({ value = 0 }: { value?: number }) {
  return <StatCard label="Live Products" value={formatNumber(value)} />;
}
