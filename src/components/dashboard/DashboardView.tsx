import React, { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  ListChecks,
  Lock,
  Plus,
  ShieldAlert,
  Sunrise,
  TrendingUp,
} from 'lucide-react';
import { CANONICAL_MARKETS, NavTab } from '../../types/trading.ts';
import { useTradingStore } from '../../context/TradingStoreContext.tsx';
import { computeDisciplineRadar } from '../../utils/gradingEngine.ts';

interface DashboardViewProps {
  onNavigate: (tab: NavTab) => void;
  onLogTrade: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({ onNavigate, onLogTrade }) => {
  const {
    trades,
    allMarkets,
    hasRulesConfigured,
    playbooks,
    gradingConfig,
    todaySessionLog,
    isTradeLoggingLocked,
  } = useTradingStore();

  const metrics = useMemo(() => {
    const executed = trades.filter((t) => t.outcome !== 'MISSED');
    const missedCount = trades.filter((t) => t.outcome === 'MISSED').length;
    const totalExecuted = executed.length;

    if (totalExecuted === 0) {
      return {
        totalExecuted: 0,
        missedCount,
        netPnl: 0,
        winRate: 0,
        profitFactor: 0,
        costOfDisobedience: 0,
        violationsCount: 0,
        earlyExitLeaksCount: 0,
        avgPlannedR: 0,
        avgRealizedR: 0,
        equityCurve: [] as {
          index: number;
          date: string;
          equity: number;
          pnl: number;
          grade: string;
        }[],
      };
    }

    const sorted = executed.slice().sort((a, b) => a.dateTime.localeCompare(b.dateTime));
    let netPnl = 0;
    let grossProfit = 0;
    let grossLoss = 0;
    let wins = 0;
    let violationsCount = 0;
    let costOfDisobedience = 0;
    let earlyExitLeaksCount = 0;
    let plannedSum = 0;
    let realizedSum = 0;

    const equityCurve = sorted.map((t, i) => {
      netPnl += t.netPnl;
      if (t.netPnl > 0) grossProfit += t.netPnl;
      if (t.netPnl < 0) grossLoss += Math.abs(t.netPnl);
      if (t.outcome === 'WIN') wins += 1;
      if (t.audit.isRuleViolation) {
        violationsCount += 1;
        if (t.netPnl < 0) {
          costOfDisobedience += Math.abs(t.netPnl);
        }
      }
      if (t.audit.hasEarlyExitLeak) {
        earlyExitLeaksCount += 1;
      }
      plannedSum += t.plannedRR;
      realizedSum += t.realizedRR;

      return {
        index: i + 1,
        date: t.dateTime.slice(0, 10),
        equity: Number(netPnl.toFixed(2)),
        pnl: t.netPnl,
        grade: t.audit.grade,
      };
    });

    const profitFactor =
      grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? Infinity : 0;

    return {
      totalExecuted,
      missedCount,
      netPnl,
      winRate: (wins / totalExecuted) * 100,
      profitFactor,
      costOfDisobedience,
      violationsCount,
      earlyExitLeaksCount,
      avgPlannedR: plannedSum / totalExecuted,
      avgRealizedR: realizedSum / totalExecuted,
      equityCurve,
    };
  }, [trades]);

  const radar = useMemo(() => computeDisciplineRadar(trades), [trades]);

  const marketBreakdown = useMemo(() => {
    const marketsToShow = allMarkets.length > 0 ? allMarkets : [...CANONICAL_MARKETS];
    return marketsToShow.map((market) => {
      const mExecuted = trades.filter(
        (t) => t.market === market && t.outcome !== 'MISSED'
      );
      const count = mExecuted.length;
      const net = mExecuted.reduce((acc, t) => acc + t.netPnl, 0);
      const wins = mExecuted.filter((t) => t.outcome === 'WIN').length;
      const violations = mExecuted.filter((t) => t.audit.isRuleViolation).length;
      const winRate = count > 0 ? (wins / count) * 100 : 0;
      const adherence = count > 0 ? ((count - violations) / count) * 100 : 0;
      const avgPlanned =
        count > 0 ? mExecuted.reduce((acc, t) => acc + t.plannedRR, 0) / count : 0;
      const avgRealized =
        count > 0 ? mExecuted.reduce((acc, t) => acc + t.realizedRR, 0) / count : 0;

      return {
        market,
        isCanonical: (CANONICAL_MARKETS as readonly string[]).includes(market),
        count,
        net,
        winRate,
        adherence,
        avgPlanned,
        avgRealized,
        violations,
      };
    });
  }, [trades, allMarkets]);

  // SVG Equity Curve Geometry
  const curveSvg = useMemo(() => {
    const pts = metrics.equityCurve;
    if (pts.length === 0) return null;

    const width = 680;
    const height = 220;
    const padX = 24;
    const padY = 20;

    const values = [0, ...pts.map((p) => p.equity)];
    const minVal = Math.min(...values);
    const maxVal = Math.max(...values);
    const span = maxVal - minVal || 100;

    const getX = (idx: number) =>
      padX + (idx / Math.max(1, pts.length)) * (width - padX * 2);
    const getY = (val: number) =>
      height - padY - ((val - minVal) / span) * (height - padY * 2);

    const coords = [{ x: getX(0), y: getY(0) }].concat(
      pts.map((p, idx) => ({ x: getX(idx + 1), y: getY(p.equity) }))
    );

    const polylinePoints = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
    const areaPoints = `${coords[0].x.toFixed(1)},${getY(0).toFixed(1)} ${polylinePoints} ${coords[
      coords.length - 1
    ].x.toFixed(1)},${getY(0).toFixed(1)}`;

    return {
      width,
      height,
      zeroY: getY(0),
      polylinePoints,
      areaPoints,
      coords,
      isPositive: metrics.netPnl >= 0,
    };
  }, [metrics]);

  // SVG 5-Axis Radar Chart Geometry
  const radarSvg = useMemo(() => {
    const cx = 135;
    const cy = 125;
    const maxR = 78;
    const axes = radar.axes;
    const count = axes.length;

    const polarPoint = (idx: number, radius: number) => {
      const angle = (Math.PI * 2 * idx) / count - Math.PI / 2;
      return {
        x: cx + radius * Math.cos(angle),
        y: cy + radius * Math.sin(angle),
      };
    };

    const rings = [0.25, 0.5, 0.75, 1.0].map((frac) =>
      axes
        .map((_, i) => {
          const p = polarPoint(i, maxR * frac);
          return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
        })
        .join(' ')
    );

    const axisLines = axes.map((a, i) => {
      const end = polarPoint(i, maxR);
      const labelPos = polarPoint(i, maxR + 22);
      return { ...a, end, labelPos };
    });

    const dataPoints = axes
      .map((a, i) => {
        const p = polarPoint(i, (Math.max(4, a.score) / 100) * maxR);
        return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
      })
      .join(' ');

    return { cx, cy, rings, axisLines, dataPoints };
  }, [radar]);

  return (
    <div className="space-y-6">
      {/* Daily Session Lock Status / Setup Readiness Banners */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Start My Day Status */}
        <div
          className={`rounded-xl border p-5 flex items-center justify-between gap-4 ${
            isTradeLoggingLocked
              ? 'border-amber-500/40 bg-[#111827]'
              : 'border-[#1E293B] bg-[#111827]'
          }`}
        >
          <div className="flex items-start gap-3">
            {isTradeLoggingLocked ? (
              <Lock size={18} className="text-amber-400 mt-0.5 shrink-0" />
            ) : (
              <Sunrise size={18} className="text-[#38BDF8] mt-0.5 shrink-0" />
            )}
            <div>
              <div className="text-sm font-semibold text-slate-100">
                {todaySessionLog
                  ? `Session Unlocked (${todaySessionLog.session})`
                  : isTradeLoggingLocked
                  ? 'Daily Session Locked'
                  : 'Pre-Market Ritual Pending'}
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                {todaySessionLog
                  ? `Mental Readiness ${todaySessionLog.mentalReadinessScore}/5 · ${
                      todaySessionLog.htfBiasNotes
                        ? todaySessionLog.htfBiasNotes.slice(0, 70)
                        : 'HTF bias logged'
                    }`
                  : 'Complete your Start My Day bias & risk ritual before opening positions.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('session')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 ${
              isTradeLoggingLocked
                ? 'bg-amber-500 text-[#090D16] hover:bg-amber-400'
                : 'border border-[#1E293B] bg-[#090D16] text-slate-200 hover:border-[#0EA5E9]/50'
            }`}
          >
            {todaySessionLog ? 'View Ritual' : 'Start My Day'}
          </button>
        </div>

        {/* Blank-Slate Setup Status */}
        <div className="rounded-xl border border-[#1E293B] bg-[#111827] p-5 flex items-center justify-between gap-4">
          <div>
            <div className="text-sm font-semibold text-slate-100">
              {hasRulesConfigured && playbooks.length > 0
                ? 'Rulebook & Grading Engine Armed'
                : 'Blank-Slate Configuration'}
            </div>
            <div className="text-xs text-slate-400 mt-0.5 font-mono">
              Playbooks: <strong className="text-slate-200">{playbooks.length}</strong> · Checklist Rules:{' '}
              <strong className="text-slate-200">{gradingConfig.rules.length}</strong> · Mistake Tags:{' '}
              <strong className="text-slate-200">{gradingConfig.mistakeTags.length}</strong>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('playbooks')}
              className="p-2 rounded-lg border border-[#1E293B] bg-[#090D16] text-slate-300 hover:text-[#38BDF8]"
              title="ICC Playbooks"
            >
              <BookOpen size={15} />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('checklist')}
              className="px-3.5 py-2 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs font-medium text-[#38BDF8] hover:border-[#0EA5E9]/50 whitespace-nowrap"
            >
              <span className="inline-flex items-center gap-1.5">
                <ListChecks size={14} />
                <span>Rules</span>
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* 5 High-Level TradeZella KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="rounded-xl border border-[#1E293B] bg-[#111827] p-5">
          <div className="text-xs font-medium text-slate-400">Net PnL</div>
          <div
            className={`mt-2 text-2xl font-mono font-bold tabular-nums ${
              metrics.totalExecuted === 0
                ? 'text-slate-500'
                : metrics.netPnl >= 0
                ? 'text-[#10B981]'
                : 'text-[#EF4444]'
            }`}
          >
            {metrics.totalExecuted === 0
              ? '$0.00'
              : `${metrics.netPnl >= 0 ? '+' : '-'}$${Math.abs(metrics.netPnl).toLocaleString(
                  undefined,
                  { minimumFractionDigits: 2, maximumFractionDigits: 2 }
                )}`}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
            {metrics.totalExecuted} executed · {metrics.missedCount} missed
          </div>
        </div>

        <div className="rounded-xl border border-[#1E293B] bg-[#111827] p-5">
          <div className="text-xs font-medium text-slate-400">Win Rate</div>
          <div className="mt-2 text-2xl font-mono font-bold tabular-nums text-slate-100">
            {metrics.winRate.toFixed(1)}%
          </div>
          <div className="mt-1.5 text-xs text-slate-500 font-mono">
            Executed trades only
          </div>
        </div>

        <div className="rounded-xl border border-[#1E293B] bg-[#111827] p-5">
          <div className="text-xs font-medium text-slate-400">Profit Factor</div>
          <div className="mt-2 text-2xl font-mono font-bold tabular-nums text-slate-100">
            {metrics.profitFactor === Infinity ? '∞' : metrics.profitFactor.toFixed(2)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 font-mono">
            Gross profit / gross loss
          </div>
        </div>

        <div className="rounded-xl border border-[#1E293B] bg-[#111827] p-5">
          <div className="text-xs font-medium text-slate-400">Cost of Disobedience</div>
          <div
            className={`mt-2 text-2xl font-mono font-bold tabular-nums ${
              metrics.costOfDisobedience > 0 ? 'text-[#EF4444]' : 'text-[#10B981]'
            }`}
          >
            ${metrics.costOfDisobedience.toLocaleString(undefined, {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
            Lost on {metrics.violationsCount} Grade-F trades
          </div>
        </div>

        <div className="rounded-xl border border-[#1E293B] bg-[#111827] p-5">
          <div className="text-xs font-medium text-slate-400">
            Avg Planned vs. Realized R
          </div>
          <div className="mt-2 text-xl font-mono font-bold tabular-nums text-[#38BDF8]">
            {metrics.avgPlannedR.toFixed(2)}R{' '}
            <span className="text-slate-500 font-normal">→</span>{' '}
            <span
              className={
                metrics.avgRealizedR < metrics.avgPlannedR * 0.7 && metrics.totalExecuted > 0
                  ? 'text-amber-400'
                  : 'text-[#10B981]'
              }
            >
              {metrics.avgRealizedR.toFixed(2)}R
            </span>
          </div>
          <div className="mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
            {metrics.earlyExitLeaksCount} early-exit leaks
          </div>
        </div>
      </div>

      {/* Main Split: Equity Curve + Strict Discipline Score Radar */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Equity Curve */}
        <div className="xl:col-span-8 rounded-xl border border-[#1E293B] bg-[#111827] p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
            <div>
              <h2 className="text-base font-semibold text-slate-100">Cumulative Equity Curve</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Realized account PnL curve (Missed setups isolated and excluded)
              </p>
            </div>
            {metrics.totalExecuted > 0 && (
              <button
                type="button"
                onClick={() => onNavigate('journal')}
                className="flex items-center gap-1.5 text-xs font-medium text-[#38BDF8] hover:underline"
              >
                <span>Open Calendar &amp; Ledger</span>
                <ArrowRight size={13} />
              </button>
            )}
          </div>

          {metrics.totalExecuted === 0 || !curveSvg ? (
            <div className="py-14 flex flex-col items-center justify-center text-center border border-dashed border-[#1E293B] rounded-lg bg-[#090D16]/60">
              <TrendingUp size={24} className="text-slate-600 mb-3" />
              <h3 className="text-sm font-medium text-slate-200">No Executed Trades Yet</h3>
              <p className="text-xs text-slate-400 mt-1 max-w-md">
                Author your ICC playbooks and hard grading rules, complete Start My Day, and log your first trade.
              </p>
              <button
                type="button"
                onClick={isTradeLoggingLocked ? () => onNavigate('session') : onLogTrade}
                className="mt-4 flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0EA5E9] hover:bg-[#38BDF8] text-[#090D16] text-xs font-semibold"
              >
                <Plus size={14} />
                <span>{isTradeLoggingLocked ? 'Start My Day' : 'Log First Trade'}</span>
              </button>
            </div>
          ) : (
            <div className="w-full overflow-x-auto">
              <svg
                viewBox={`0 0 ${curveSvg.width} ${curveSvg.height}`}
                className="w-full h-56 overflow-visible"
                role="img"
                aria-label="Equity curve chart"
              >
                <defs>
                  <linearGradient id="cloudxEqGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop
                      offset="0%"
                      stopColor={curveSvg.isPositive ? '#10B981' : '#EF4444'}
                      stopOpacity="0.25"
                    />
                    <stop
                      offset="100%"
                      stopColor={curveSvg.isPositive ? '#10B981' : '#EF4444'}
                      stopOpacity="0"
                    />
                  </linearGradient>
                </defs>
                <line
                  x1="24"
                  y1={curveSvg.zeroY}
                  x2={curveSvg.width - 24}
                  y2={curveSvg.zeroY}
                  stroke="#1E293B"
                  strokeDasharray="4 4"
                />
                <polygon points={curveSvg.areaPoints} fill="url(#cloudxEqGrad)" />
                <polyline
                  fill="none"
                  stroke={curveSvg.isPositive ? '#10B981' : '#EF4444'}
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  points={curveSvg.polylinePoints}
                />
                {curveSvg.coords.slice(1).map((c, idx) => {
                  const pt = metrics.equityCurve[idx];
                  const isFail = pt?.grade === 'F - VIOLATION';
                  return (
                    <circle
                      key={idx}
                      cx={c.x}
                      cy={c.y}
                      r={isFail ? 4.5 : 3.5}
                      fill={isFail ? '#EF4444' : '#38BDF8'}
                      stroke="#090D16"
                      strokeWidth="1.5"
                    >
                      <title>{`#${pt.index} · ${pt.date} · Net $${pt.pnl.toFixed(2)} · Grade ${pt.grade}`}</title>
                    </circle>
                  );
                })}
              </svg>
            </div>
          )}
        </div>

        {/* Strict Discipline Score Radar (0-100) */}
        <div className="xl:col-span-4 rounded-xl border border-[#1E293B] bg-[#111827] p-6 flex flex-col justify-between">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-100">Strict Discipline Radar</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                5-axis execution integrity score (0–100)
              </p>
            </div>
            <div
              className={`text-2xl font-mono font-bold tabular-nums ${
                metrics.totalExecuted === 0
                  ? 'text-slate-500'
                  : radar.overallScore >= 85
                  ? 'text-[#10B981]'
                  : radar.overallScore >= 65
                  ? 'text-[#38BDF8]'
                  : 'text-[#EF4444]'
              }`}
            >
              {radar.overallScore.toFixed(0)}
              <span className="text-xs font-normal text-slate-500">/100</span>
            </div>
          </div>

          <div className="my-2 flex justify-center">
            <svg viewBox="0 0 270 250" className="w-full max-w-[270px] h-56">
              {radarSvg.rings.map((pts, i) => (
                <polygon
                  key={i}
                  points={pts}
                  fill="none"
                  stroke="#1E293B"
                  strokeWidth="1"
                />
              ))}

              {radarSvg.axisLines.map((axis, i) => (
                <g key={i}>
                  <line
                    x1={radarSvg.cx}
                    y1={radarSvg.cy}
                    x2={axis.end.x}
                    y2={axis.end.y}
                    stroke="#1E293B"
                    strokeWidth="1"
                  />
                  <text
                    x={axis.labelPos.x}
                    y={axis.labelPos.y}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fill="#94A3B8"
                    fontSize="10"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {axis.label}
                  </text>
                </g>
              ))}

              {metrics.totalExecuted > 0 && (
                <polygon
                  points={radarSvg.dataPoints}
                  fill="#0EA5E9"
                  fillOpacity="0.22"
                  stroke="#38BDF8"
                  strokeWidth="2"
                />
              )}
            </svg>
          </div>

          <div className="grid grid-cols-5 gap-1 pt-2 border-t border-[#1E293B] text-center font-mono">
            {radar.axes.map((a) => (
              <div key={a.label}>
                <div className="text-[10px] text-slate-500 truncate">{a.label}</div>
                <div className="text-xs font-semibold text-slate-200 tabular-nums">
                  {metrics.totalExecuted > 0 ? `${a.score.toFixed(0)}%` : '—'}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 5 Canonical Markets Performance Table */}
      <div className="rounded-xl border border-[#1E293B] bg-[#111827] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#1E293B] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-100">
              Canonical Market Performance
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              US100, US30, GBPUSD, GBPJPY, XAUUSD &amp; custom pairs (executed trades)
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#1E293B] text-xs font-medium text-slate-400">
                <th className="py-3 px-6">Market</th>
                <th className="py-3 px-4 text-right">Trades</th>
                <th className="py-3 px-4 text-right">Win Rate</th>
                <th className="py-3 px-4 text-right">Planned → Realized R</th>
                <th className="py-3 px-4 text-right">Rule Adherence</th>
                <th className="py-3 px-6 text-right">Net PnL</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E293B] text-sm">
              {marketBreakdown.map((row) => (
                <tr key={row.market} className="hover:bg-[#161F30]/50 transition-colors">
                  <td className="py-3 px-6 font-mono font-semibold text-slate-100">
                    {row.market}
                    {!row.isCanonical && (
                      <span className="ml-2 text-[11px] font-sans font-normal text-slate-500">
                        Custom
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-300">
                    {row.count}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-300">
                    {row.count > 0 ? `${row.winRate.toFixed(1)}%` : '—'}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-300">
                    {row.count > 0
                      ? `${row.avgPlanned.toFixed(2)}R → ${row.avgRealized.toFixed(2)}R`
                      : '—'}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">
                    {row.count > 0 ? (
                      <span className={row.violations > 0 ? 'text-[#EF4444]' : 'text-[#10B981]'}>
                        {row.adherence.toFixed(1)}%
                        {row.violations > 0 && ` (${row.violations} F)`}
                      </span>
                    ) : (
                      <span className="text-slate-500">—</span>
                    )}
                  </td>
                  <td
                    className={`py-3 px-6 text-right font-mono font-semibold tabular-nums ${
                      row.count === 0
                        ? 'text-slate-500'
                        : row.net >= 0
                        ? 'text-[#10B981]'
                        : 'text-[#EF4444]'
                    }`}
                  >
                    {row.count === 0
                      ? '$0.00'
                      : `${row.net >= 0 ? '+' : '-'}$${Math.abs(row.net).toFixed(2)}`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Execution & Disobedience Alerts */}
      {(metrics.violationsCount > 0 || metrics.earlyExitLeaksCount > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {metrics.violationsCount > 0 && (
            <div className="rounded-xl border border-red-500/35 bg-[#111827] px-5 py-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 text-xs text-red-300">
                <ShieldAlert size={17} className="text-[#EF4444] shrink-0" />
                <span>
                  <strong>{metrics.violationsCount}</strong> F-Grade rule violations cost{' '}
                  <strong className="font-mono">${metrics.costOfDisobedience.toFixed(2)}</strong>.
                </span>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('grading')}
                className="text-xs font-semibold text-red-300 underline whitespace-nowrap"
              >
                Inspect
              </button>
            </div>
          )}

          {metrics.earlyExitLeaksCount > 0 && (
            <div className="rounded-xl border border-amber-500/35 bg-[#111827] px-5 py-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 text-xs text-amber-300">
                <AlertTriangle size={17} className="text-amber-400 shrink-0" />
                <span>
                  <strong>{metrics.earlyExitLeaksCount}</strong> winning trades flagged for Early-Exit R-Leak.
                </span>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('grading')}
                className="text-xs font-semibold text-amber-300 underline whitespace-nowrap"
              >
                Audit Leaks
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
