import { useState, type ReactNode } from 'react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ReferenceDot, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { npr } from '@/lib/format';
import { cn } from '@/lib/utils';

export const SERIES = ['#16527a', '#45b1f8', '#2fd3a0', '#12a676', '#a9dbfb', '#8fe6c8', '#7a9cc0', '#0a6d8a', '#c7d9ea', '#5b7fd6'];
const axis = { tick: { fill: '#0d1b45', fontSize: '0.86rem' }, tickLine: false } as const;
/** 2500000 → 2.5M */
const millions = (v: number) => (v >= 1e6 ? `${(v / 1e6).toFixed(1)}M` : v >= 1000 ? `${Math.round(v / 1000)}K` : String(v));
/** 2500000 → 25L */
const lakhs = (v: number) => (v >= 1e5 ? `${+(v / 1e5).toFixed(1)}L` : v >= 1000 ? `${+(v / 1000).toFixed(1)}K` : String(v));

const Tip = ({ active, payload, label }: any) =>
  active && payload?.length ? (
    <div className="rounded-lg border border-line bg-white px-3 py-2 text-[0.86rem] shadow-lg">
      <p className="font-semibold">{payload[0].payload.full || label}</p>
      {payload.map((p: any) => <p key={p.dataKey} className="flex items-center gap-2"><i className="size-2.5 rounded-full" style={{ background: p.color || p.fill }} />{p.name}: <b className="font-semibold">{npr(p.value)}</b></p>)}
    </div>
  ) : null;

export type Slice = { name: string; value: number; color?: string };
export const Donut = ({ data, center, className, thick = '62%' }: { data: Slice[]; center: ReactNode; className?: string; thick?: string }) => {
  const total = data.reduce((s, d) => s + d.value, 0);
  const shown = total ? data.filter((d) => d.value > 0) : [{ name: 'None', value: 1, color: '#dbe7f3' }];
  return (
    <div className={cn('relative aspect-square w-[10.5rem] shrink-0', className)}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie data={shown} dataKey="value" innerRadius={thick} outerRadius="100%" startAngle={90} endAngle={-270} stroke="#f4f9fe" strokeWidth={total && shown.length > 1 ? 2 : 0} isAnimationActive={false}>
            {shown.map((d, i) => <Cell key={d.name} fill={d.color || SERIES[data.findIndex((x) => x.name === d.name) % SERIES.length] || SERIES[i]} />)}
          </Pie>
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 grid place-content-center text-center leading-tight">{center}</div>
    </div>
  );
};
export const Dot = ({ color, square }: { color: string; square?: boolean }) => <i className={cn('inline-block size-[0.95rem] shrink-0', square ? 'rounded-[0.25rem]' : 'rounded-full')} style={{ background: color }} />;

const Callout = ({ viewBox, text, fill, below }: any) => {
  const { x = 0, y = 0, width = 0 } = viewBox || {};
  const w = text.length * 7.6 + 18;
  const cx = x + width / 2;
  return (
    <g pointerEvents="none">
      <path d={`M${cx - 5} ${y - 12}h10l-5 6z`} fill={fill} />
      <rect x={cx - w / 2} y={y - 38} width={w} height={27} rx={6} fill={fill} />
      <text x={cx} y={y - 20} textAnchor="middle" fill="#fff" fontSize={12.5} fontWeight={700}>{text}</text>
      {below}
    </g>
  );
};

/** Dashboard: sales and profit, with the month before last called out until the mouse moves over the chart. */
export const TrendArea = ({ data }: { data: { label: string; full: string; sales: number; profit: number }[] }) => {
  const [hover, setHover] = useState(false);
  const pin = data[data.length - 2];
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data} margin={{ top: 34, right: 14, left: 0, bottom: 0 }} onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}>
        <defs>
          <linearGradient id="gs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3f93cf" stopOpacity={0.55} /><stop offset="1" stopColor="#3f93cf" stopOpacity={0.12} /></linearGradient>
          <linearGradient id="gp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2fd3a0" stopOpacity={0.75} /><stop offset="1" stopColor="#2fd3a0" stopOpacity={0.1} /></linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke="#e1ebf6" />
        <XAxis dataKey="label" {...axis} axisLine={false} padding={{ left: 12, right: 0 }} />
        <YAxis {...axis} axisLine={false} tickFormatter={millions} width={48} domain={[0, (max: number) => Math.ceil((max * 1.2) / 5e5) * 5e5 || 5e5]} />
        <Tooltip content={<Tip />} />
        <Area type="monotone" dataKey="sales" name="Sales" stroke="#0b5ba5" strokeWidth={2.5} fill="url(#gs)" dot={{ r: 3.5, fill: '#0b5ba5', stroke: 'none' }} isAnimationActive={false} />
        <Area type="monotone" dataKey="profit" name="Profit" stroke="#12dca0" strokeWidth={2.5} fill="url(#gp)" dot={{ r: 3, fill: '#12dca0', stroke: 'none' }} isAnimationActive={false} />
        {!hover && pin && pin.sales > 0 && <ReferenceDot x={pin.label} y={pin.sales} r={5} fill="#0b5ba5" stroke="#fff" label={<Callout text={npr(pin.sales)} fill="#014562" />} />}
        {!hover && pin && pin.profit > 0 && <ReferenceDot x={pin.label} y={pin.profit} r={5} fill="#12dca0" stroke="#fff" label={<Callout text={npr(pin.profit)} fill="#0fb783" />} />}
      </AreaChart>
    </ResponsiveContainer>
  );
};

/** Monthly bars with the newest month picked out, as in the approved screens. */
export const MonthBars = ({ data, name }: { data: { label: string; full: string; value: number }[]; name: string }) => {
  const last = data[data.length - 1];
  return (
    <div className="relative h-full min-h-40">
      <div className="absolute top-0 right-0 z-1 rounded-lg border border-line bg-white px-3 py-1.5 text-[0.88rem] leading-snug shadow-soft"><p>{last?.full}</p><p className="font-bold text-[#0aa06a]">{npr(last?.value)}</p></div>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 52, right: 4, left: 0, bottom: 0 }} barCategoryGap="16%">
          <CartesianGrid vertical={false} stroke="#d5e3f1" />
          <XAxis dataKey="label" {...axis} axisLine={{ stroke: '#b9cde0' }} />
          <YAxis {...axis} axisLine={{ stroke: '#b9cde0' }} tickFormatter={lakhs} width={42} />
          <Tooltip cursor={{ fill: '#2fd3a01f' }} content={<Tip />} />
          <Bar dataKey="value" name={name} radius={[4, 4, 0, 0]} isAnimationActive={false}>
            {data.map((d, i) => <Cell key={d.full} fill={i === data.length - 1 ? '#27cf97' : '#9cd0f5'} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};

export const TwoLines = ({ data }: { data: { label: string; full: string; purchases: number; sales: number }[] }) => (
  <div className="flex h-full min-h-48 flex-col">
    <p className="mb-1 flex justify-center gap-7 text-[0.87rem] text-navy">
      {[['Purchases (NPR)', '#12a85c'], ['Sales (NPR)', '#0f62e6']].map(([n, c]) => <span key={n} className="flex items-center gap-1.5"><i className="relative h-0.5 w-6" style={{ background: c }}><i className="absolute -top-1 left-2 size-2.5 rounded-full" style={{ background: c }} /></i>{n}</span>)}
    </p>
    <div className="min-h-0 flex-1">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 14, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="#d5e3f1" />
          <XAxis dataKey="label" {...axis} axisLine={{ stroke: '#b9cde0' }} padding={{ left: 16, right: 8 }} />
          <YAxis {...axis} axisLine={{ stroke: '#b9cde0' }} tickFormatter={lakhs} width={42} />
          <Tooltip content={<Tip />} />
          <Line dataKey="sales" name="Sales" stroke="#0f62e6" strokeWidth={2.2} dot={{ r: 4, fill: '#0f62e6' }} isAnimationActive={false} />
          <Line dataKey="purchases" name="Purchases" stroke="#12a85c" strokeWidth={2.2} dot={{ r: 4, fill: '#12a85c' }} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  </div>
);
