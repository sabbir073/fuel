"use client";

import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  LineChart, Line, BarChart, Bar, PieChart, Pie, Cell, RadialBarChart, RadialBar,
} from "recharts";

const tooltipStyle = {
  backgroundColor: "rgba(255,255,255,0.96)",
  border: "1px solid #e2e8f0",
  borderRadius: 8,
  boxShadow: "0 4px 12px rgba(15,23,42,0.08)",
  color: "#0f172a",
  fontSize: 12,
};

const grid = { stroke: "rgba(148,163,184,0.20)", strokeDasharray: "3 3" };

const axisProps = {
  tick: { fontSize: 11, fill: "rgb(100,116,139)" },
  axisLine: { stroke: "rgba(148,163,184,0.25)" },
  tickLine: false as const,
};

/* ─── Area: time-series stacked ─────────────────────────── */
export function StackedAreaChart({
  data,
  keys,
  height = 280,
}: {
  data: any[];
  keys: { key: string; label: string; color: string }[];
  height?: number;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
        <CartesianGrid {...grid} />
        <XAxis dataKey="date" {...axisProps} />
        <YAxis {...axisProps} tickFormatter={(v) => Intl.NumberFormat("en", { notation: "compact" }).format(v)} />
        <Tooltip contentStyle={tooltipStyle} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        {keys.map(({ key, label, color }) => (
          <Area key={key} type="monotone" dataKey={key} name={label} stackId="1" stroke={color} fill={color} fillOpacity={0.35} />
        ))}
      </AreaChart>
    </ResponsiveContainer>
  );
}

/* ─── Line ──────────────────────────────────────────────── */
export function SimpleLineChart({
  data,
  keys,
  height = 240,
}: {
  data: any[];
  keys: { key: string; label: string; color: string }[];
  height?: number;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
        <CartesianGrid {...grid} />
        <XAxis dataKey="date" {...axisProps} />
        <YAxis {...axisProps} tickFormatter={(v) => Intl.NumberFormat("en", { notation: "compact" }).format(v)} />
        <Tooltip contentStyle={tooltipStyle} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        {keys.map(({ key, label, color }) => (
          <Line key={key} type="monotone" dataKey={key} name={label} stroke={color} strokeWidth={2} dot={false} />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}

/* ─── Horizontal bar (top N) ────────────────────────────── */
export function HorizontalBar({
  data,
  xKey = "value",
  yKey = "label",
  color = "#0E7A3C",
  height = 320,
}: {
  data: any[];
  xKey?: string;
  yKey?: string;
  color?: string;
  height?: number;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} layout="vertical" margin={{ top: 4, right: 16, left: 60, bottom: 0 }}>
        <CartesianGrid {...grid} horizontal={false} />
        <XAxis type="number" {...axisProps} tickFormatter={(v) => Intl.NumberFormat("en", { notation: "compact" }).format(v)} />
        <YAxis type="category" dataKey={yKey} {...axisProps} width={120} />
        <Tooltip contentStyle={tooltipStyle} />
        <Bar dataKey={xKey} fill={color} radius={[0, 6, 6, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

/* ─── Vertical bar grouped ──────────────────────────────── */
export function VerticalBar({
  data,
  xKey,
  bars,
  height = 280,
}: {
  data: any[];
  xKey: string;
  bars: { key: string; label: string; color: string }[];
  height?: number;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
        <CartesianGrid {...grid} />
        <XAxis dataKey={xKey} {...axisProps} />
        <YAxis {...axisProps} tickFormatter={(v) => Intl.NumberFormat("en", { notation: "compact" }).format(v)} />
        <Tooltip contentStyle={tooltipStyle} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        {bars.map(({ key, label, color }) => (
          <Bar key={key} dataKey={key} name={label} fill={color} radius={[6, 6, 0, 0]} />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}

/* ─── Donut / Pie ───────────────────────────────────────── */
export function DonutChart({
  data,
  height = 260,
}: {
  data: { name: string; value: number; color?: string }[];
  height?: number;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <PieChart>
        <Pie
          data={data}
          dataKey="value"
          nameKey="name"
          innerRadius="55%"
          outerRadius="80%"
          paddingAngle={2}
          stroke="none"
        >
          {data.map((d, i) => (
            <Cell key={i} fill={d.color || PALETTE[i % PALETTE.length]} />
          ))}
        </Pie>
        <Tooltip contentStyle={tooltipStyle} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
      </PieChart>
    </ResponsiveContainer>
  );
}

/* ─── Gauge (single radial) ─────────────────────────────── */
export function Gauge({
  value,
  max = 100,
  label,
  color = "#0E7A3C",
  height = 200,
}: {
  value: number;
  max?: number;
  label?: string;
  color?: string;
  height?: number;
}) {
  const data = [{ name: label ?? "value", value, fill: color }];
  return (
    <ResponsiveContainer width="100%" height={height}>
      <RadialBarChart innerRadius="60%" outerRadius="100%" data={data} startAngle={210} endAngle={-30}>
        <RadialBar background={{ fill: "rgba(148,163,184,0.18)" }} dataKey="value" cornerRadius={20} />
        <Tooltip contentStyle={tooltipStyle} />
      </RadialBarChart>
    </ResponsiveContainer>
  );
}

const PALETTE = ["#0E7A3C", "#3FB46A", "#65DA8C", "#F2A60E", "#D32F2F", "#0EA5E9", "#A855F7", "#EC4899"];
