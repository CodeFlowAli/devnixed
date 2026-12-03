import React from 'react';
import { Calendar, Clock, LucideIcon } from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import campusHeroImg from '../../assets/images/hero_modern_school_1795618302746.jpg';
import { ActivityLogEntry } from '../../types';

/* ============================================================================
   1. EXECUTIVE CAMPUS WELCOME BANNER (Matching Reference Hero Strip)
   ============================================================================ */
export interface WelcomeBannerProps {
  greeting?: string;
  userName: string;
  subtitle: string;
  brandTitle: string;
  brandTagline: string;
  brandLogoText: string;
  brandLogoUrl?: string;
  roleLabel: string;
}

export const DashboardWelcomeBanner: React.FC<WelcomeBannerProps> = ({
  greeting = 'Welcome Back,',
  userName,
  subtitle,
  brandTitle,
  brandTagline,
  brandLogoText,
  brandLogoUrl,
  roleLabel,
}) => {
  const now = new Date();
  const formattedDate = now.toLocaleDateString('en-US', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const formattedTime = now.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <div className="relative overflow-hidden rounded-2xl border border-[#1E2534] bg-[#12151C] text-white">
      {/* Verified Campus Background Photography */}
      <img
        src={campusHeroImg}
        alt={`${brandTitle} campus view`}
        referrerPolicy="no-referrer"
        className="absolute inset-0 h-full w-full object-cover object-center opacity-55"
      />
      {/* Measured Left-to-Right Navy Contrast Scrim (WCAG AA >= 4.5:1) */}
      <div className="absolute inset-0 bg-gradient-to-r from-[#12151C] via-[#12151C]/90 to-[#12151C]/45" />

      <div className="relative z-10 flex flex-col justify-between gap-4 px-6 py-5 sm:flex-row sm:items-center sm:px-7 sm:py-6">
        <div className="max-w-xl">
          <p className="text-xs font-semibold text-[#60A5FA]">{greeting}</p>
          <h1 className="mt-0.5 font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            {userName}
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-slate-200 sm:text-sm">{subtitle}</p>
          <div className="mt-3.5 flex flex-wrap items-center gap-4 text-xs text-slate-300 tabular-nums">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-[#0077F5]" />
              <span>{formattedDate}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-[#0077F5]" />
              <span>{formattedTime}</span>
            </span>
            <span className="text-slate-400">·</span>
            <span className="font-semibold text-white">{roleLabel}</span>
          </div>
        </div>

        {/* Right Institutional Emblem Block */}
        <div className="hidden items-center gap-3 rounded-xl border border-white/15 bg-[#12151C]/70 px-4 py-3 backdrop-blur-xs md:flex shrink-0">
          {brandLogoUrl ? (
            <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white p-1">
              <img
                src={brandLogoUrl}
                alt={brandTitle}
                className="h-full w-full object-contain rounded"
              />
            </div>
          ) : (
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0077F5] font-display text-sm font-extrabold text-white">
              {brandLogoText}
            </div>
          )}
          <div className="text-left">
            <p className="font-display text-sm font-bold text-white leading-tight">{brandTitle}</p>
            <p className="mt-0.5 text-[11px] text-slate-300 max-w-[180px] truncate">
              {brandTagline}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   2. EXECUTIVE KPI STAT CARD (Circular Accent Icon + Tabular Value + Trend)
   ============================================================================ */
export type KpiTone = 'blue' | 'emerald' | 'navy' | 'amber' | 'rose' | 'indigo';

const TONE_MAP: Record<KpiTone, { circle: string; trend: string }> = {
  blue: { circle: 'bg-[#0077F5] text-white', trend: 'text-[#0077F5]' },
  emerald: { circle: 'bg-[#16A34A] text-white', trend: 'text-[#16A34A]' },
  navy: { circle: 'bg-[#12151C] text-white', trend: 'text-[#12151C]' },
  amber: { circle: 'bg-[#D97706] text-white', trend: 'text-[#D97706]' },
  rose: { circle: 'bg-[#DC2626] text-white', trend: 'text-[#DC2626]' },
  indigo: { circle: 'bg-[#2563EB] text-white', trend: 'text-[#2563EB]' },
};

export interface KpiStatCardProps {
  label: string;
  value: string | number;
  subtext: string;
  trendText?: string;
  tone?: KpiTone;
  icon: LucideIcon;
  onClick?: () => void;
}

export const KpiStatCard: React.FC<KpiStatCardProps> = ({
  label,
  value,
  subtext,
  trendText,
  tone = 'blue',
  icon: Icon,
  onClick,
}) => {
  const styles = TONE_MAP[tone];
  const Comp = onClick ? 'button' : 'div';
  return (
    <Comp
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`flex items-center gap-3.5 rounded-2xl border border-[#E2E8F2] bg-white p-4 text-left transition-colors ${
        onClick ? 'hover:border-[#0077F5] cursor-pointer' : ''
      }`}
    >
      <div
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${styles.circle}`}
      >
        <Icon className="h-5 w-5" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-medium text-[#64748B]">{label}</p>
        <p className="mt-0.5 truncate font-display text-xl font-extrabold tracking-tight text-[#12151C] tabular-nums">
          {value}
        </p>
        <div className="mt-0.5 flex items-center gap-1.5 text-[11px] truncate">
          {trendText && (
            <span className={`font-bold tabular-nums ${styles.trend}`}>{trendText}</span>
          )}
          <span className="truncate text-[#64748B]">{subtext}</span>
        </div>
      </div>
    </Comp>
  );
};

/* ============================================================================
   3. DONUT OVERVIEW CHART CARD (Center Metric + Right Legend)
   ============================================================================ */
export interface DonutSegment {
  name: string;
  value: number;
  color: string;
}

export const DonutOverviewCard: React.FC<{
  title: string;
  subtitle?: string;
  centerValue: string;
  centerLabel: string;
  data: DonutSegment[];
}> = ({ title, subtitle, centerValue, centerLabel, data }) => {
  const safeData = data.some((d) => d.value > 0)
    ? data
    : [{ name: 'No Data', value: 1, color: '#E2E8F2' }];

  return (
    <div className="flex flex-col justify-between rounded-2xl border border-[#E2E8F2] bg-white p-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-sm font-bold text-[#12151C]">{title}</h3>
          {subtitle && <p className="text-[11px] text-[#64748B]">{subtitle}</p>}
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between gap-4">
        <div className="relative h-36 w-36 shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={safeData}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                innerRadius={44}
                outerRadius={62}
                paddingAngle={2}
                strokeWidth={0}
              >
                {safeData.map((entry, idx) => (
                  <Cell key={idx} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip
                formatter={(val) => [Number(val ?? 0), 'Count']}
                contentStyle={{
                  borderRadius: 10,
                  border: '1px solid #E2E8F2',
                  fontSize: 11,
                }}
              />
            </PieChart>
          </ResponsiveContainer>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="font-display text-lg font-extrabold text-[#12151C] tabular-nums leading-none">
              {centerValue}
            </span>
            <span className="mt-1 text-[10px] font-semibold text-[#64748B]">{centerLabel}</span>
          </div>
        </div>

        <div className="flex-1 space-y-2.5 min-w-0">
          {data.map((item) => (
            <div key={item.name} className="flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: item.color }}
                />
                <span className="truncate font-medium text-[#475569]">{item.name}</span>
              </div>
              <span className="font-bold tabular-nums text-[#12151C]">{item.value}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   4. QUICK ACTIONS MENU TILE GRID (Right Sidebar Quick Buttons)
   ============================================================================ */
export interface QuickActionItem {
  label: string;
  icon: LucideIcon;
  onClick: () => void;
}

export const QuickActionsPanel: React.FC<{
  title?: string;
  actions: QuickActionItem[];
  onViewAll?: () => void;
}> = ({ title = 'Quick Actions', actions, onViewAll }) => (
  <div className="rounded-2xl border border-[#E2E8F2] bg-white p-5">
    <div className="flex items-center justify-between gap-2">
      <h3 className="font-display text-sm font-bold text-[#12151C]">{title}</h3>
      {onViewAll && (
        <button
          type="button"
          onClick={onViewAll}
          className="text-[11px] font-semibold text-[#0077F5] hover:underline cursor-pointer"
        >
          View All
        </button>
      )}
    </div>
    <div className="mt-3.5 grid grid-cols-3 gap-2.5">
      {actions.map((item) => {
        const Icon = item.icon;
        return (
          <button
            key={item.label}
            type="button"
            onClick={item.onClick}
            className="group flex flex-col items-center justify-center gap-2 rounded-xl border border-[#E5EAF2] bg-[#F6F8FC] px-2 py-3 text-center transition-all hover:border-[#0077F5] hover:bg-[#0077F5]/[0.06] cursor-pointer"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0077F5]/10 text-[#0077F5] transition-colors group-hover:bg-[#0077F5] group-hover:text-white">
              <Icon className="h-4 w-4" />
            </div>
            <span className="text-[11px] font-semibold leading-tight text-[#12151C]">
              {item.label}
            </span>
          </button>
        );
      })}
    </div>
  </div>
);

/* ============================================================================
   5. UPCOMING EVENTS & SCHEDULE RAIL PANEL
   ============================================================================ */
export interface UpcomingEventItem {
  id: string;
  day: string;
  month: string;
  title: string;
  meta: string;
  category: string;
}

export const UpcomingEventsPanel: React.FC<{
  title?: string;
  events: UpcomingEventItem[];
  onViewAll?: () => void;
}> = ({ title = 'Upcoming Events', events, onViewAll }) => (
  <div className="rounded-2xl border border-[#E2E8F2] bg-white p-5">
    <div className="flex items-center justify-between gap-2">
      <h3 className="font-display text-sm font-bold text-[#12151C]">{title}</h3>
      {onViewAll && (
        <button
          type="button"
          onClick={onViewAll}
          className="text-[11px] font-semibold text-[#0077F5] hover:underline cursor-pointer"
        >
          View All
        </button>
      )}
    </div>
    <div className="mt-3.5 space-y-3">
      {events.map((ev) => (
        <div
          key={ev.id}
          className="flex items-center justify-between gap-3 rounded-xl border border-[#F1F5F9] bg-[#F8FAFC] p-2.5"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl bg-[#0077F5]/10 text-[#0077F5]">
              <span className="font-display text-sm font-extrabold leading-none tabular-nums">
                {ev.day}
              </span>
              <span className="mt-0.5 text-[10px] font-bold uppercase leading-none">
                {ev.month}
              </span>
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-[#12151C]">{ev.title}</p>
              <p className="truncate text-[11px] text-[#64748B]">{ev.meta}</p>
            </div>
          </div>
          <span className="shrink-0 text-[11px] font-semibold text-[#0077F5]">{ev.category}</span>
        </div>
      ))}
    </div>
  </div>
);

/* ============================================================================
   6. RECENT ACTIVITY RAIL PANEL
   ============================================================================ */
export const RecentActivityPanel: React.FC<{
  title?: string;
  logs: ActivityLogEntry[];
  onViewAll?: () => void;
}> = ({ title = 'Recent Activity', logs, onViewAll }) => (
  <div className="rounded-2xl border border-[#E2E8F2] bg-white p-5">
    <div className="flex items-center justify-between gap-2">
      <h3 className="font-display text-sm font-bold text-[#12151C]">{title}</h3>
      {onViewAll && (
        <button
          type="button"
          onClick={onViewAll}
          className="text-[11px] font-semibold text-[#0077F5] hover:underline cursor-pointer"
        >
          View All
        </button>
      )}
    </div>
    <div className="mt-3.5 space-y-3">
      {logs.slice(0, 4).map((log, i) => (
        <div key={log.id} className="flex items-start gap-3">
          <div
            className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[11px] font-bold ${
              i % 3 === 0
                ? 'bg-[#0077F5]/10 text-[#0077F5]'
                : i % 3 === 1
                ? 'bg-[#16A34A]/10 text-[#16A34A]'
                : 'bg-[#12151C]/10 text-[#12151C]'
            }`}
          >
            {log.module.slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-[#12151C] leading-snug line-clamp-2">
              {log.action}
            </p>
            <p className="mt-0.5 text-[11px] text-[#64748B] tabular-nums">
              {log.actorName} · {log.timestamp}
            </p>
          </div>
        </div>
      ))}
      {logs.length === 0 && (
        <p className="text-xs text-[#64748B]">No recent actions recorded yet.</p>
      )}
    </div>
  </div>
);

/* ============================================================================
   7. HORIZONTAL PROGRESS SUMMARY TABLE (Fee / Plan / Subject Collection Bars)
   ============================================================================ */
export interface ProgressSummaryRow {
  label: string;
  amountLabel: string;
  pct: number;
  pendingLabel?: string;
}

export const ProgressSummaryCard: React.FC<{
  title: string;
  periodLabel: string;
  col1Label: string;
  col2Label: string;
  col3Label: string;
  rows: ProgressSummaryRow[];
  totalRow?: { label: string; amountLabel: string; pct: number; pendingLabel?: string };
}> = ({ title, periodLabel, col1Label, col2Label, col3Label, rows, totalRow }) => (
  <div className="rounded-2xl border border-[#E2E8F2] bg-white p-5">
    <div className="flex items-center justify-between gap-2">
      <h3 className="font-display text-sm font-bold text-[#12151C]">{title}</h3>
      <span className="text-xs font-medium text-[#64748B]">{periodLabel}</span>
    </div>

    <div className="mt-3.5 overflow-x-auto">
      <table className="w-full text-left text-xs">
        <thead className="border-b border-[#E5EAF2] text-[11px] text-[#64748B]">
          <tr>
            <th className="pb-2.5 font-semibold">{col1Label}</th>
            <th className="pb-2.5 text-right font-semibold">{col2Label}</th>
            <th className="pb-2.5 pl-4 font-semibold">{col3Label}</th>
            <th className="pb-2.5 text-right font-semibold">Pending</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#F1F5F9]">
          {rows.map((r) => (
            <tr key={r.label}>
              <td className="py-2.5 font-semibold text-[#12151C] whitespace-nowrap">{r.label}</td>
              <td className="py-2.5 text-right font-medium tabular-nums text-[#475569] whitespace-nowrap">
                {r.amountLabel}
              </td>
              <td className="py-2.5 pl-4 min-w-[130px]">
                <div className="flex items-center gap-2">
                  <span className="w-8 font-semibold tabular-nums text-[#12151C]">{r.pct}%</span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#E5EAF2]">
                    <div
                      className="h-full rounded-full bg-[#0077F5]"
                      style={{ width: `${Math.min(100, Math.max(0, r.pct))}%` }}
                    />
                  </div>
                </div>
              </td>
              <td className="py-2.5 text-right font-semibold tabular-nums text-[#64748B] whitespace-nowrap">
                {r.pendingLabel ?? `${Math.max(0, 100 - r.pct)}%`}
              </td>
            </tr>
          ))}
        </tbody>
        {totalRow && (
          <tfoot>
            <tr className="border-t border-[#E2E8F2] font-bold">
              <td className="pt-3 text-[#12151C]">{totalRow.label}</td>
              <td className="pt-3 text-right tabular-nums text-[#12151C]">
                {totalRow.amountLabel}
              </td>
              <td className="pt-3 pl-4">
                <div className="flex items-center gap-2">
                  <span className="w-8 tabular-nums text-[#0077F5]">{totalRow.pct}%</span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#E5EAF2]">
                    <div
                      className="h-full rounded-full bg-[#12151C]"
                      style={{ width: `${Math.min(100, Math.max(0, totalRow.pct))}%` }}
                    />
                  </div>
                </div>
              </td>
              <td className="pt-3 text-right tabular-nums text-[#12151C]">
                {totalRow.pendingLabel ?? `${Math.max(0, 100 - totalRow.pct)}%`}
              </td>
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  </div>
);
