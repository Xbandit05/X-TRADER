import React, { useMemo } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Scale,
  ShieldAlert,
  Tag,
  XCircle,
} from 'lucide-react';
import { useTradingStore } from '../../context/TradingStoreContext.tsx';
import {
  computeGlobalConsistency,
  computeMistakeAttribution,
} from '../../utils/gradingEngine.ts';

export const GradingAuditView: React.FC = () => {
  const { trades } = useTradingStore();

  const executedTrades = useMemo(
    () => trades.filter((t) => t.outcome !== 'MISSED'),
    [trades]
  );

  const consistency = useMemo(() => computeGlobalConsistency(trades), [trades]);
  const mistakeAttribution = useMemo(() => computeMistakeAttribution(trades), [trades]);

  const gradeDistribution = useMemo(() => {
    const counts = { 'A+': 0, A: 0, B: 0, C: 0, 'F - VIOLATION': 0 };
    executedTrades.forEach((t) => {
      if (t.audit.grade !== 'MISSED') {
        counts[t.audit.grade] = (counts[t.audit.grade] || 0) + 1;
      }
    });
    return counts;
  }, [executedTrades]);

  const sortedExecuted = useMemo(
    () => executedTrades.slice().sort((a, b) => b.dateTime.localeCompare(a.dateTime)),
    [executedTrades]
  );

  return (
    <div className="space-y-6">
      {/* Prop-Firm Consistency Score Meter */}
      <div className="rounded-xl border border-[#1E293B] bg-[#111827] p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Scale size={17} className="text-[#38BDF8]" />
              <h2 className="text-base font-semibold text-slate-100">
                Prop-Firm Consistency Score Meter
              </h2>
            </div>
            <p className="text-xs text-slate-400 mt-1 font-mono">
              Formula: (Highest Single Day Profit / Total Cumulative Profit) × 100%
            </p>
          </div>

          <div className="text-right font-mono">
            <div className="text-xs text-slate-400">Consistency Concentration</div>
            <div
              className={`text-2xl font-bold tabular-nums ${
                consistency.totalCumulativeProfit <= 0
                  ? 'text-slate-500'
                  : consistency.consistencyScorePct <= 30
                  ? 'text-[#10B981]'
                  : consistency.consistencyScorePct <= 45
                  ? 'text-[#38BDF8]'
                  : 'text-[#EF4444]'
              }`}
            >
              {consistency.consistencyScorePct.toFixed(1)}%
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <div className="h-3 w-full rounded-full bg-[#090D16] border border-[#1E293B] overflow-hidden">
            <div
              className={`h-full transition-all duration-300 ${
                consistency.consistencyScorePct <= 30
                  ? 'bg-[#10B981]'
                  : consistency.consistencyScorePct <= 45
                  ? 'bg-[#0EA5E9]'
                  : 'bg-[#EF4444]'
              }`}
              style={{
                width: `${Math.min(100, Math.max(0, consistency.consistencyScorePct))}%`,
              }}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between text-xs text-slate-400 font-mono">
            <span>
              Highest Single Day:{' '}
              <strong className="text-slate-200">
                ${consistency.highestSingleDayProfit.toFixed(2)}
              </strong>
              {consistency.highestProfitDayDate && ` (${consistency.highestProfitDayDate})`}
            </span>
            <span>
              Total Cumulative Profit:{' '}
              <strong
                className={
                  consistency.totalCumulativeProfit >= 0 ? 'text-[#10B981]' : 'text-[#EF4444]'
                }
              >
                ${consistency.totalCumulativeProfit.toFixed(2)}
              </strong>
            </span>
          </div>
        </div>
      </div>

      {/* Mistake Cost Attribution Table */}
      <div className="rounded-xl border border-[#1E293B] bg-[#111827] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#1E293B] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Tag size={16} className="text-amber-400" />
            <div>
              <h3 className="text-base font-semibold text-slate-100">
                Mistake Cost Attribution ($)
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Quantifies exact dollar loss caused by custom mistake tags, Grade-F violations, and Early-Exit R-Leaks
              </p>
            </div>
          </div>
        </div>

        {mistakeAttribution.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-400">
            No behavioral mistake tags, F-grade rule violations, or early-exit leaks recorded across executed trades yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#1E293B] text-xs font-medium text-slate-400">
                  <th className="py-3 px-6">Mistake / Violation Category</th>
                  <th className="py-3 px-4 text-right">Tagged Trades</th>
                  <th className="py-3 px-4 text-right">Losing Trades</th>
                  <th className="py-3 px-4 text-right">Gross Dollar Cost</th>
                  <th className="py-3 px-6 text-right">Net Impact</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E293B] text-xs font-mono">
                {mistakeAttribution.map((row) => (
                  <tr key={row.tag} className="hover:bg-[#161F30]/50">
                    <td className="py-3 px-6 font-sans font-semibold text-slate-100">
                      {row.tag}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums text-slate-300">
                      {row.tradesCount}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums text-slate-300">
                      {row.losingTradesCount}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums font-bold text-[#EF4444]">
                      -${row.grossCostDollars.toFixed(2)}
                    </td>
                    <td
                      className={`py-3 px-6 text-right tabular-nums font-semibold ${
                        row.netImpactDollars >= 0 ? 'text-[#10B981]' : 'text-[#EF4444]'
                      }`}
                    >
                      {row.netImpactDollars >= 0 ? '+' : '-'}$
                      {Math.abs(row.netImpactDollars).toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Grade Distribution Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
        {(['A+', 'A', 'B', 'C', 'F - VIOLATION'] as const).map((grade) => {
          const isFail = grade === 'F - VIOLATION';
          return (
            <div key={grade} className="rounded-xl border border-[#1E293B] bg-[#111827] p-4">
              <div
                className={`text-xs font-mono font-bold ${
                  isFail
                    ? 'text-[#EF4444]'
                    : grade === 'A+' || grade === 'A'
                    ? 'text-[#10B981]'
                    : 'text-[#38BDF8]'
                }`}
              >
                {grade}
              </div>
              <div className="mt-2 text-2xl font-mono font-bold tabular-nums text-slate-100">
                {gradeDistribution[grade]}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                {executedTrades.length > 0
                  ? `${((gradeDistribution[grade] / executedTrades.length) * 100).toFixed(1)}% of exec`
                  : '0%'}
              </div>
            </div>
          );
        })}
      </div>

      {/* Rule-by-Rule Audit Log */}
      <div className="rounded-xl border border-[#1E293B] bg-[#111827] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#1E293B] flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-100">
              Deterministic Trade Grading &amp; R-Leak Audit Log
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Complete rule-by-rule verification, early-exit capture %, and violation trace per executed trade
            </p>
          </div>
          <span className="text-xs font-mono text-slate-500">
            {sortedExecuted.length} executed audits
          </span>
        </div>

        {sortedExecuted.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-400">
            No executed trades audited yet. Log an executed trade to view its deterministic trace.
          </div>
        ) : (
          <div className="divide-y divide-[#1E293B]">
            {sortedExecuted.map((t) => (
              <div key={t.id} className="p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="font-mono font-bold text-slate-100">
                        {t.market} {t.direction}
                      </span>
                      <span className="text-slate-600" aria-hidden="true">·</span>
                      <span className="font-mono text-xs text-slate-400">
                        {t.dateTime.replace('T', ' ')}
                      </span>
                      <span className="text-slate-600" aria-hidden="true">·</span>
                      <span className="text-xs text-[#38BDF8]">
                        {t.playbookName || 'Unassigned'}
                      </span>
                      <span className="text-slate-600" aria-hidden="true">·</span>
                      <span className="text-xs text-slate-400">{t.accountName}</span>
                    </div>
                    <div className="mt-1 text-xs font-mono text-slate-400">
                      Risk {t.riskPercent.toFixed(2)}% · Plan {t.plannedRR.toFixed(2)}R → Real{' '}
                      {t.realizedRR.toFixed(2)}R · Weighted {t.audit.weightedScorePct.toFixed(1)}% (
                      {t.audit.earnedWeight}/{t.audit.totalWeight} pts)
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <div
                      className={`text-sm font-mono font-semibold tabular-nums ${
                        t.netPnl >= 0 ? 'text-[#10B981]' : 'text-[#EF4444]'
                      }`}
                    >
                      {t.netPnl >= 0 ? '+' : '-'}${Math.abs(t.netPnl).toFixed(2)}
                    </div>
                    <div
                      className={`px-3 py-1 rounded-lg border font-mono text-xs font-bold ${
                        t.audit.isRuleViolation
                          ? 'border-red-500/40 bg-red-500/15 text-[#EF4444]'
                          : 'border-emerald-500/40 bg-emerald-500/15 text-[#10B981]'
                      }`}
                    >
                      {t.audit.grade}
                    </div>
                  </div>
                </div>

                {/* Early-Exit R-Leak Notice */}
                {t.audit.hasEarlyExitLeak && t.audit.earlyExitLeakReason && (
                  <div className="p-3 rounded-lg border border-amber-500/40 bg-amber-950/20 flex items-center gap-2 text-xs text-amber-300">
                    <AlertTriangle size={14} className="text-amber-400 shrink-0" />
                    <span>{t.audit.earlyExitLeakReason}</span>
                  </div>
                )}

                {/* Specific Violation Reasons */}
                {t.audit.isRuleViolation && (
                  <div className="p-3.5 rounded-lg border border-red-500/40 bg-red-950/20 space-y-1">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#EF4444]">
                      <ShieldAlert size={14} />
                      <span>
                        Disqualified to F - VIOLATION
                        {t.netPnl > 0 ? ' (Profitable trade disqualified by strict rule enforcement)' : ''}
                      </span>
                    </div>
                    {t.audit.hardRuleFailures.map((h, i) => (
                      <div key={`h-${i}`} className="text-xs text-red-300 pl-5">
                        • Unchecked Hard Rule: {h}
                      </div>
                    ))}
                    {t.audit.numericLimitBreaches.map((b, i) => (
                      <div key={`n-${i}`} className="text-xs text-red-300 pl-5">
                        • Numeric Breach: {b}
                      </div>
                    ))}
                  </div>
                )}

                {/* Rule Pass/Fail Matrix */}
                {t.checklistResponses.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    {t.checklistResponses.map((cr) => (
                      <div
                        key={cr.ruleId}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          {cr.passed ? (
                            <CheckCircle2 size={13} className="text-[#10B981] shrink-0" />
                          ) : (
                            <XCircle size={13} className="text-[#EF4444] shrink-0" />
                          )}
                          <span className="truncate text-slate-300">{cr.label}</span>
                        </div>
                        <span className="font-mono text-[10px] text-slate-500 shrink-0">
                          {cr.isHardRule ? 'HARD' : `${cr.weight}p`}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
