import React, { useMemo } from 'react';
import { ArrowRight, Plus, TrendingUp } from 'lucide-react';
import { CANONICAL_MARKETS, NavTab } from '../../types/trading.ts';
import { useTradingStore } from '../../context/TradingStoreContext.tsx';

interface DashboardViewProps {
  onNavigate: (tab: NavTab) => void;
  onLogTrade: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({ onNavigate, onLogTrade }) => {
  const { trades, allMarkets } = useTradingStore();

  const metrics = useMemo(() => {
    const executed = trades.filter((t) => t.outcome !== 'MISSED');
    const total = executed.length;

    if (total === 0) {
      return {
        total: 0,
        wins: 0,
        losses: 0,
        netPnl: 0,
        winRate: 0,
        profitFactor: 0,
        avgWin: 0,
        avgLoss: 0,
        equityCurve: [] as { index: number; date: string; equity: number; pnl: number }[],
        recent: [] as typeof executed,
      };
    }

    const sorted = executed.slice().sort((a, b) => a.dateTime.localeCompare(b.dateTime));
    let netPnl = 0;
    let grossProfit = 0;
    let grossLoss = 0;
    let wins = 0;
    let losses = 0;

    const equityCurve = sorted.map((t, i) => {
      netPnl += t.netPnl;
      if (t.netPnl > 0) grossProfit += t.netPnl;
      if (t.netPnl < 0) grossLoss += Math.abs(t.netPnl);
      if (t.outcome === 'WIN') wins += 1;
      if (t.outcome === 'LOSS') losses += 1;

      return {
        index: i + 1,
        date: t.dateTime.slice(0, 10),
        equity: Number(netPnl.toFixed(2)),
        pnl: t.netPnl,
      };
    });

    const profitFactor =
      grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? Infinity : 0;

    return {
      total,
      wins,
      losses,
      netPnl,
      winRate: (wins / total) * 100,
      profitFactor,
      avgWin: wins > 0 ? grossProfit / wins : 0,
      avgLoss: losses > 0 ? grossLoss / losses : 0,
      equityCurve,
      recent: executed
        .slice()
        .sort((a, b) => b.dateTime.localeCompare(a.dateTime))
        .slice(0, 6),
    };
  }, [trades]);

  const marketBreakdown = useMemo(() => {
    const marketsToShow = allMarkets.length > 0 ? allMarkets : [...CANONICAL_MARKETS];
    return marketsToShow.map((market) => {
      const mTrades = trades.filter((t) => t.market === market && t.outcome !== 'MISSED');
      const count = mTrades.length;
      const net = mTrades.reduce((acc, t) => acc + t.netPnl, 0);
      const wins = mTrades.filter((t) => t.outcome === 'WIN').length;
      const avgRR =
        count > 0 ? mTrades.reduce((acc, t) => acc + t.plannedRR, 0) / count : 0;

      return {
        market,
        count,
        net,
        winRate: count > 0 ? (wins / count) * 100 : 0,
        avgRR,
      };
    });
  }, [trades, allMarkets]);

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

  return (
    <div className="space-y-6">
      {/* 4 Clean KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-[#1E293B] bg-[#111827] p-5">
          <div className="text-xs font-medium text-slate-400">Net PnL</div>
          <div
            className={`mt-2 text-2xl font-mono font-bold tabular-nums ${
              metrics.total === 0
                ? 'text-slate-500'
                : metrics.netPnl >= 0
                ? 'text-[#10B981]'
                : 'text-[#EF4444]'
            }`}
          >
            {metrics.total === 0
              ? '$0.00'
              : `${metrics.netPnl >= 0 ? '+' : '-'}$${Math.abs(metrics.netPnl).toLocaleString(
                  undefined,
                  { minimumFractionDigits: 2, maximumFractionDigits: 2 }
                )}`}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
            {metrics.total} logged trades
          </div>
        </div>

        <div className="rounded-xl border border-[#1E293B] bg-[#111827] p-5">
          <div className="text-xs font-medium text-slate-400">Win Rate</div>
          <div className="mt-2 text-2xl font-mono font-bold tabular-nums text-slate-100">
            {metrics.winRate.toFixed(1)}%
          </div>
          <div className="mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
            {metrics.wins}W · {metrics.losses}L
          </div>
        </div>

        <div className="rounded-xl border border-[#1E293B] bg-[#111827] p-5">
          <div className="text-xs font-medium text-slate-400">Profit Factor</div>
          <div className="mt-2 text-2xl font-mono font-bold tabular-nums text-[#38BDF8]">
            {metrics.profitFactor === Infinity ? '∞' : metrics.profitFactor.toFixed(2)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 font-mono">
            Gross profit / gross loss
          </div>
        </div>

        <div className="rounded-xl border border-[#1E293B] bg-[#111827] p-5">
          <div className="text-xs font-medium text-slate-400">Avg Win / Avg Loss</div>
          <div className="mt-2 text-xl font-mono font-bold tabular-nums">
            <span className="text-[#10B981]">+${metrics.avgWin.toFixed(0)}</span>
            <span className="text-slate-600 mx-1.5">/</span>
            <span className="text-[#EF4444]">-${metrics.avgLoss.toFixed(0)}</span>
          </div>
          <div className="mt-1.5 text-xs text-slate-500 font-mono">Average payoff</div>
        </div>
      </div>

      {/* Main Split: Equity Curve + Recent Trades */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7 rounded-xl border border-[#1E293B] bg-[#111827] p-6">
          <div className="flex items-center justify-between gap-4 mb-5">
            <div>
              <h2 className="text-base font-semibold text-slate-100">Equity Curve</h2>
              <p className="text-xs text-slate-400 mt-0.5">Cumulative account performance</p>
            </div>
            {metrics.total > 0 && (
              <button
                type="button"
                onClick={() => onNavigate('journal')}
                className="flex items-center gap-1.5 text-xs font-medium text-[#38BDF8] hover:underline"
              >
                <span>Open Calendar</span>
                <ArrowRight size={13} />
              </button>
            )}
          </div>

          {metrics.total === 0 || !curveSvg ? (
            <div className="py-14 flex flex-col items-center justify-center text-center border border-dashed border-[#1E293B] rounded-lg bg-[#090D16]/60">
              <TrendingUp size={24} className="text-slate-600 mb-3" />
              <h3 className="text-sm font-medium text-slate-200">No Trades Logged Yet</h3>
              <p className="text-xs text-slate-400 mt-1 max-w-sm">
                Log your first trade to see your cumulative equity curve and performance stats.
              </p>
              <button
                type="button"
                onClick={onLogTrade}
                className="mt-4 flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0EA5E9] hover:bg-[#38BDF8] text-[#090D16] text-xs font-semibold"
              >
                <Plus size={14} />
                <span>Log First Trade</span>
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
                  <linearGradient id="iccBanditEqGrad" x1="0" y1="0" x2="0" y2="1">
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
                <polygon points={curveSvg.areaPoints} fill="url(#iccBanditEqGrad)" />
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
                  return (
                    <circle
                      key={idx}
                      cx={c.x}
                      cy={c.y}
                      r={3.5}
                      fill={pt.pnl >= 0 ? '#10B981' : '#EF4444'}
                      stroke="#090D16"
                      strokeWidth="1.5"
                    >
                      <title>{`#${pt.index} · ${pt.date} · $${pt.pnl.toFixed(2)}`}</title>
                    </circle>
                  );
                })}
              </svg>
            </div>
          )}
        </div>

        {/* Recent Trades */}
        <div className="xl:col-span-5 rounded-xl border border-[#1E293B] bg-[#111827] overflow-hidden flex flex-col">
          <div className="px-6 py-4 border-b border-[#1E293B] flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-100">Recent Trades</h2>
            <button
              type="button"
              onClick={() => onNavigate('journal')}
              className="text-xs font-medium text-[#38BDF8] hover:underline"
            >
              View All
            </button>
          </div>

          {metrics.recent.length === 0 ? (
            <div className="flex-1 flex items-center justify-center p-10 text-xs text-slate-500 text-center">
              Your latest trades will appear here once logged.
            </div>
          ) : (
            <div className="divide-y divide-[#1E293B]">
              {metrics.recent.map((t) => (
                <div
                  key={t.id}
                  onClick={() => onNavigate('journal')}
                  className="px-6 py-3.5 flex items-center justify-between gap-3 hover:bg-[#161F30]/50 cursor-pointer transition-colors"
                >
                  <div>
                    <div className="flex items-center gap-2 font-mono text-xs">
                      <span className="font-bold text-slate-100">{t.market}</span>
                      <span
                        className={
                          t.direction === 'BUY' ? 'text-[#10B981]' : 'text-[#EF4444]'
                        }
                      >
                        {t.direction}
                      </span>
                      <span className="text-slate-600">·</span>
                      <span className="text-slate-400">{t.session}</span>
                    </div>
                    <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                      {t.dateTime.replace('T', ' ')}
                      {t.playbookName && t.playbookName !== 'Unassigned'
                        ? ` · ${t.playbookName}`
                        : ''}
                    </div>
                  </div>
                  <div
                    className={`font-mono text-sm font-bold tabular-nums ${
                      t.netPnl >= 0 ? 'text-[#10B981]' : 'text-[#EF4444]'
                    }`}
                  >
                    {t.netPnl >= 0 ? '+' : '-'}${Math.abs(t.netPnl).toFixed(2)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Market Performance */}
      <div className="rounded-xl border border-[#1E293B] bg-[#111827] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#1E293B]">
          <h2 className="text-base font-semibold text-slate-100">Market Breakdown</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Performance across US100, US30, GBPUSD, GBPJPY, XAUUSD &amp; custom pairs
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#1E293B] text-xs font-medium text-slate-400">
                <th className="py-3 px-6">Market</th>
                <th className="py-3 px-4 text-right">Trades</th>
                <th className="py-3 px-4 text-right">Win Rate</th>
                <th className="py-3 px-4 text-right">Avg R:R</th>
                <th className="py-3 px-6 text-right">Net PnL</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E293B] text-sm">
              {marketBreakdown.map((row) => (
                <tr key={row.market} className="hover:bg-[#161F30]/50 transition-colors">
                  <td className="py-3 px-6 font-mono font-semibold text-slate-100">
                    {row.market}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-300">
                    {row.count}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-300">
                    {row.count > 0 ? `${row.winRate.toFixed(1)}%` : '—'}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-300">
                    {row.count > 0 ? `${row.avgRR.toFixed(2)}R` : '—'}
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
    </div>
  );
};
