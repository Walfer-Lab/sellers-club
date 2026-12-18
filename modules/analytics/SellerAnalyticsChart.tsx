"use client";

import React, { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  TooltipContentProps,
} from "recharts";
import { createClient } from "@/utils/SupabaseClient";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ChartBarLineIcon,
  ChartHistogramIcon,
  ChartLineData02Icon,
  Loading03Icon,
} from "@hugeicons/core-free-icons";

type TrendPoint = {
  day: string;
  earnings: number;
  sales_count: number;
};

type ChartType = "line" | "bar" | "area";
type Metric = "earnings" | "sales_count";
type RangeDays = 7 | 30 | 90;

function useSellerTrend(sellerId: string, days: RangeDays) {
  const [data, setData] = useState<TrendPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!sellerId) return;
    const supabase = createClient();
    const abortController = new AbortController();

    async function fetchTrend() {
      setLoading(true);
      const { data: rows, error: rpcErr } = await supabase.rpc(
        "get_seller_daily_trend",
        {
          p_seller_id: sellerId,
          p_days: days,
        }
      );

      if (abortController.signal.aborted) return;

      if (rpcErr) {
        setError("Unable to load analytics chart right now.");
        setData([]);
      } else {
        setData((rows as TrendPoint[]) ?? []);
        setError(null);
      }
      setLoading(false);
    }

    fetchTrend();
    return () => abortController.abort();
  }, [sellerId, days]);

  return { data, loading, error };
}

const formatDay = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });

const formatMetricValue = (metric: Metric, value: number) =>
  metric === "earnings"
    ? `₹${Number(value).toLocaleString("en-IN", {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
      })}`
    : value.toString();

const METRIC_LABEL: Record<Metric, string> = {
  earnings: "Earnings",
  sales_count: "Sales",
};

function ChartTooltip({
  active,
  payload,
  label,
  metric,
}: TooltipContentProps<number, string> & { metric: Metric }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-neutral-950 text-white rounded-xl px-3 py-2 shadow-lg border border-neutral-800">
      <p className="text-[11px] text-neutral-400 font-general mb-0.5">
        {formatDay(label as string)}
      </p>
      <p className="text-xs font-general font-semibold text-white">
        {METRIC_LABEL[metric]}:{" "}
        {formatMetricValue(metric, payload[0].value as number)}
      </p>
    </div>
  );
}

function SegmentButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`px-3.5 py-1.5 rounded-full text-xs font-general font-semibold transition-colors cursor-pointer ${
        active
          ? "bg-neutral-950 text-white"
          : "bg-white border border-gray-200 text-neutral-600 hover:bg-neutral-100"
      }`}
    >
      {children}
    </button>
  );
}

function ChartInner({
  data,
  chartType,
  metric,
}: {
  data: TrendPoint[];
  chartType: ChartType;
  metric: Metric;
}) {
  const tooltipRenderer = (props: TooltipContentProps<number, string>) => (
    <ChartTooltip {...props} metric={metric} />
  );

  const xAxis = (
    <XAxis
      dataKey="day"
      tickFormatter={formatDay}
      tick={{ fontSize: 11, fill: "#71717a" }}
      axisLine={false}
      tickLine={false}
      interval="preserveStartEnd"
    />
  );
  const yAxis = (
    <YAxis
      tick={{ fontSize: 11, fill: "#71717a" }}
      axisLine={false}
      tickLine={false}
      width={45}
    />
  );
  const grid = <CartesianGrid stroke="#e4e4e7" vertical={false} />;
  const margin = { top: 8, right: 8, left: -16, bottom: 0 };

  if (chartType === "line") {
    return (
      <LineChart data={data} margin={margin}>
        {grid}
        {xAxis}
        {yAxis}
        <Tooltip content={tooltipRenderer as never} />
        <Line
          type="monotone"
          dataKey={metric}
          stroke="#111111"
          strokeWidth={2.2}
          dot={false}
          activeDot={{ r: 5, fill: "#111111" }}
        />
      </LineChart>
    );
  }

  if (chartType === "bar") {
    return (
      <BarChart data={data} margin={margin}>
        {grid}
        {xAxis}
        {yAxis}
        <Tooltip content={tooltipRenderer as never} cursor={{ fill: "#f4f4f5" }} />
        <Bar dataKey={metric} fill="#18181b" radius={[5, 5, 0, 0]} />
      </BarChart>
    );
  }

  return (
    <AreaChart data={data} margin={margin}>
      <defs>
        <linearGradient id="inkFade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#18181b" stopOpacity={0.22} />
          <stop offset="100%" stopColor="#18181b" stopOpacity={0} />
        </linearGradient>
      </defs>
      {grid}
      {xAxis}
      {yAxis}
      <Tooltip content={tooltipRenderer as never} />
      <Area
        type="monotone"
        dataKey={metric}
        stroke="#111111"
        strokeWidth={2.2}
        fill="url(#inkFade)"
      />
    </AreaChart>
  );
}

export default function SellerAnalyticsChart({
  sellerId: sellerIdProp = "",
}: {
  sellerId?: string;
}) {
  const [fallbackSellerId, setFallbackSellerId] = useState("");

  useEffect(() => {
    if (sellerIdProp) return;
    const supabase = createClient();
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) setFallbackSellerId(user.id);
    });
  }, [sellerIdProp]);

  const resolvedSellerId = sellerIdProp || fallbackSellerId;

  const [chartType, setChartType] = useState<ChartType>("area");
  const [metric, setMetric] = useState<Metric>("earnings");
  const [range, setRange] = useState<RangeDays>(30);

  const { data, loading, error } = useSellerTrend(resolvedSellerId, range);

  const total = useMemo(
    () => data.reduce((sum, point) => sum + Number(point[metric] || 0), 0),
    [data, metric]
  );

  return (
    <div className="flex flex-col bg-[#FAFAFA] border border-gray-200/80 rounded-2xl p-5 sm:p-6 gap-5 w-full">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <p className="text-xs text-neutral-500 font-general font-semibold uppercase tracking-wider">
            {METRIC_LABEL[metric]} trend
          </p>
          <p className="font-cabinet text-2xl text-neutral-950 font-bold tracking-tight mt-0.5">
            {loading ? "—" : formatMetricValue(metric, total)}
          </p>
        </div>

        <div className="flex gap-2">
          <SegmentButton
            active={metric === "earnings"}
            onClick={() => setMetric("earnings")}
          >
            Earnings
          </SegmentButton>
          <SegmentButton
            active={metric === "sales_count"}
            onClick={() => setMetric("sales_count")}
          >
            Sales
          </SegmentButton>
        </div>
      </div>

      <div className="w-full h-60 sm:h-72">
        {loading ? (
          <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-neutral-500">
            <HugeiconsIcon
              icon={Loading03Icon}
              size={22}
              className="animate-spin text-neutral-900"
            />
            <p className="text-xs font-general font-medium">Loading analytics…</p>
          </div>
        ) : error ? (
          <div className="w-full h-full flex items-center justify-center">
            <p className="text-xs text-red-600 font-general font-medium">
              {error}
            </p>
          </div>
        ) : data.length === 0 ? (
          <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-center">
            <Image
              src="/illustrations/empty-payments.svg"
              alt="No analytics data"
              width={160}
              height={114}
              className="w-36 h-auto"
            />
            <p className="text-xs font-general font-medium text-neutral-500">
              No activity recorded for this range yet.
            </p>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <ChartInner data={data} chartType={chartType} metric={metric} />
          </ResponsiveContainer>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => setChartType("line")}
            className={`p-2 rounded-full border cursor-pointer transition-colors ${
              chartType === "line"
                ? "bg-neutral-950 text-white border-neutral-950"
                : "bg-white text-neutral-600 border-gray-200 hover:bg-neutral-100"
            }`}
            aria-label="Line chart"
          >
            <HugeiconsIcon icon={ChartLineData02Icon} size={15} strokeWidth={1.7} />
          </button>
          <button
            type="button"
            onClick={() => setChartType("bar")}
            className={`p-2 rounded-full border cursor-pointer transition-colors ${
              chartType === "bar"
                ? "bg-neutral-950 text-white border-neutral-950"
                : "bg-white text-neutral-600 border-gray-200 hover:bg-neutral-100"
            }`}
            aria-label="Bar chart"
          >
            <HugeiconsIcon icon={ChartHistogramIcon} size={15} strokeWidth={1.7} />
          </button>
          <button
            type="button"
            onClick={() => setChartType("area")}
            className={`p-2 rounded-full border cursor-pointer transition-colors ${
              chartType === "area"
                ? "bg-neutral-950 text-white border-neutral-950"
                : "bg-white text-neutral-600 border-gray-200 hover:bg-neutral-100"
            }`}
            aria-label="Area chart"
          >
            <HugeiconsIcon icon={ChartBarLineIcon} size={15} strokeWidth={1.7} />
          </button>
        </div>

        <div className="flex gap-1.5">
          <SegmentButton active={range === 7} onClick={() => setRange(7)}>
            7D
          </SegmentButton>
          <SegmentButton active={range === 30} onClick={() => setRange(30)}>
            30D
          </SegmentButton>
          <SegmentButton active={range === 90} onClick={() => setRange(90)}>
            90D
          </SegmentButton>
        </div>
      </div>
    </div>
  );
}
