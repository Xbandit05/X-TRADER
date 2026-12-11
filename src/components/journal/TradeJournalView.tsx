import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Edit3,
  FileText,
  List,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
  XCircle,
} from 'lucide-react';
import { NavTab, TradeRecord } from '../../types/trading.ts';
import { useTradingStore } from '../../context/TradingStoreContext.tsx';
import { StoredImage } from '../common/StoredImage.tsx';

interface TradeJournalViewProps {
  onOpenNewTrade: () => void;
  onEditTrade: (trade: TradeRecord) => void;
  onNavigate: (tab: NavTab) => void;
}

type JournalViewMode = 'ledger' | 'calendar';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const TradeJournalView: React.FC<TradeJournalViewProps> = ({
  onOpenNewTrade,
  onEditTrade,
  onNavigate,
}) => {
  const {
    trades,
    playbooks,
    dailySessionLogs,
    allMarkets,
    deleteTrade,
    hasRulesConfigured,
    isTradeLoggingLocked,
  } = useTradingStore();

  const [viewMode, setViewMode] = useState<JournalViewMode>('ledger');
  const [search, setSearch] = useState('');
  const [marketFilter, setMarketFilter] = useState('ALL');
  const [playbookFilter, setPlaybookFilter] = useState('ALL');
  const [gradeFilter, setGradeFilter] = useState('ALL');
  const [selectedTradeId, setSelectedTradeId] = useState<string | null>(null);

  // Calendar State
  const now = new Date();
  const [calYear, setCalYear] = useState(now.getFullYear());
  const [calMonth, setCalMonth] = useState(now.getMonth()); // 0 - 11
  const [selectedCalendarDay, setSelectedCalendarDay] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return trades
      .filter((t) => {
        if (marketFilter !== 'ALL' && t.market !== marketFilter) return false;
        if (playbookFilter !== 'ALL' && t.playbookId !== playbookFilter) return false;
        if (gradeFilter === 'VIOLATIONS' && !t.audit.isRuleViolation) return false;
        if (gradeFilter === 'LEAKS' && !t.audit.hasEarlyExitLeak) return false;
        if (gradeFilter === 'MISSED' && t.outcome !== 'MISSED') return false;
        if (
          gradeFilter !== 'ALL' &&
          gradeFilter !== 'VIOLATIONS' &&
          gradeFilter !== 'LEAKS' &&
          gradeFilter !== 'MISSED' &&
          t.audit.grade !== gradeFilter
        ) {
          return false;
        }
        if (q) {
          const hay = `${t.market} ${t.accountName} ${t.session} ${t.playbookName} ${t.mistakeTags.join(' ')} ${t.executionNotes}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.dateTime.localeCompare(a.dateTime));
  }, [trades, search, marketFilter, playbookFilter, gradeFilter]);

  const selectedTrade = useMemo(
    () =>
      filtered.find((t) => t.id === selectedTradeId) ||
      trades.find((t) => t.id === selectedTradeId) ||
      filtered[0] ||
      null,
    [filtered, trades, selectedTradeId]
  );

  // Monthly P&L Calendar Grid Data
  const calendarData = useMemo(() => {
    const monthPrefix = `${calYear}-${String(calMonth + 1).padStart(2, '0')}`;
    const dayMap = new Map<
      string,
      {
        netPnl: number;
        executedCount: number;
        missedCount: number;
        violationsCount: number;
        leaksCount: number;
        trades: TradeRecord[];
      }
    >();

    trades.forEach((t) => {
      const d = t.dateTime.slice(0, 10);
      if (!d.startsWith(monthPrefix)) return;
      const prev = dayMap.get(d) || {
        netPnl: 0,
        executedCount: 0,
        missedCount: 0,
        violationsCount: 0,
        leaksCount: 0,
        trades: [],
      };
      if (t.outcome === 'MISSED') {
        prev.missedCount += 1;
      } else {
        prev.executedCount += 1;
        prev.netPnl += t.netPnl;
        if (t.audit.isRuleViolation) prev.violationsCount += 1;
        if (t.audit.hasEarlyExitLeak) prev.leaksCount += 1;
      }
      prev.trades.push(t);
      dayMap.set(d, prev);
    });

    const firstDayOfWeek = new Date(calYear, calMonth, 1).getDay();
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();

    const cells: {
      dayNum: number | null;
      dateStr: string | null;
      summary: {
        netPnl: number;
        executedCount: number;
        missedCount: number;
        violationsCount: number;
        leaksCount: number;
        trades: TradeRecord[];
      } | null;
    }[] = [];

    for (let i = 0; i < firstDayOfWeek; i++) {
      cells.push({ dayNum: null, dateStr: null, summary: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${monthPrefix}-${String(d).padStart(2, '0')}`;
      cells.push({
        dayNum: d,
        dateStr,
        summary: dayMap.get(dateStr) || null,
      });
    }

    let monthlyPnl = 0;
    let tradingDays = 0;
    let greenDays = 0;
    let monthlyViolations = 0;

    dayMap.forEach((info) => {
      if (info.executedCount > 0) {
        tradingDays += 1;
        monthlyPnl += info.netPnl;
        if (info.netPnl > 0) greenDays += 1;
        monthlyViolations += info.violationsCount;
      }
    });

    const monthLabel = new Date(calYear, calMonth, 1).toLocaleDateString(undefined, {
      month: 'long',
      year: 'numeric',
    });

    return {
      monthLabel,
      cells,
      monthlyPnl,
      tradingDays,
      greenDays,
      monthlyViolations,
      dayMap,
    };
  }, [trades, calYear, calMonth]);

  const handlePrevMonth = () => {
    if (calMonth === 0) {
      setCalYear((y) => y - 1);
      setCalMonth(11);
    } else {
      setCalMonth((m) => m - 1);
    }
    setSelectedCalendarDay(null);
  };

  const handleNextMonth = () => {
    if (calMonth === 11) {
      setCalYear((y) => y + 1);
      setCalMonth(0);
    } else {
      setCalMonth((m) => m + 1);
    }
    setSelectedCalendarDay(null);
  };

  const selectedDayTrades = useMemo(() => {
    if (!selectedCalendarDay) return [];
    return trades
      .filter((t) => t.dateTime.slice(0, 10) === selectedCalendarDay)
      .sort((a, b) => b.dateTime.localeCompare(a.dateTime));
  }, [trades, selectedCalendarDay]);

  const selectedDaySession = useMemo(() => {
    if (!selectedCalendarDay) return null;
    return dailySessionLogs.find((l) => l.date === selectedCalendarDay) || null;
  }, [dailySessionLogs, selectedCalendarDay]);

  const handlePrimaryLogAction = () => {
    if (isTradeLoggingLocked) {
      onNavigate('session');
    } else {
      onOpenNewTrade();
    }
  };

  return (
    <div className="space-y-6">
      {/* Rule Warning Banner if rules aren't configured yet */}
      {!hasRulesConfigured && (
        <div className="rounded-xl border border-[#1E293B] bg-[#111827] p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <ShieldAlert size={18} className="text-[#38BDF8] shrink-0" />
            <div className="text-sm text-slate-300">
              Configure your checklist rules and risk limits before logging executed trades so the strict grading engine can audit your setups.
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('checklist')}
            className="px-4 py-2 rounded-lg bg-[#0EA5E9] hover:bg-[#38BDF8] text-[#090D16] text-xs font-semibold whitespace-nowrap"
          >
            Set Grading Rules
          </button>
        </div>
      )}

      {/* Top View Mode Switcher & Search/Filters Bar */}
      <div className="rounded-xl border border-[#1E293B] bg-[#111827] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border border-[#1E293B] bg-[#090D16] p-1 shrink-0">
          <button
            type="button"
            onClick={() => setViewMode('ledger')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
              viewMode === 'ledger'
                ? 'bg-[#111827] text-[#38BDF8]'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <List size={14} />
            <span>Trade Ledger</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('calendar')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
              viewMode === 'calendar'
                ? 'bg-[#111827] text-[#38BDF8]'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <CalendarDays size={14} />
            <span>Monthly P&amp;L Calendar</span>
          </button>
        </div>

        {viewMode === 'ledger' && (
          <div className="flex flex-wrap items-center gap-2.5 flex-1 justify-end">
            <div className="relative flex-1 min-w-[180px] max-w-xs">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search market, playbook, tag..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-[#0EA5E9]"
              />
            </div>

            <select
              value={marketFilter}
              onChange={(e) => setMarketFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs font-mono text-slate-200"
            >
              <option value="ALL">All Markets</option>
              {allMarkets.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>

            <select
              value={playbookFilter}
              onChange={(e) => setPlaybookFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs text-slate-200"
            >
              <option value="ALL">All Playbooks</option>
              {playbooks.map((pb) => (
                <option key={pb.id} value={pb.id}>
                  {pb.name}
                </option>
              ))}
            </select>

            <select
              value={gradeFilter}
              onChange={(e) => setGradeFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs font-mono text-slate-200"
            >
              <option value="ALL">All Grades</option>
              <option value="A+">Grade A+</option>
              <option value="A">Grade A</option>
              <option value="B">Grade B</option>
              <option value="C">Grade C</option>
              <option value="VIOLATIONS">F - Violations Only</option>
              <option value="LEAKS">Early-Exit Leaks Only</option>
              <option value="MISSED">Missed Setups Only</option>
            </select>
          </div>
        )}

        <button
          type="button"
          onClick={handlePrimaryLogAction}
          className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0EA5E9] hover:bg-[#38BDF8] text-[#090D16] text-xs font-semibold whitespace-nowrap shrink-0"
        >
          <Plus size={14} />
          <span>{isTradeLoggingLocked ? 'Start My Day' : 'Log Trade'}</span>
        </button>
      </div>

      {/* VIEW MODE 1: TRADE LEDGER */}
      {viewMode === 'ledger' ? (
        trades.length === 0 ? (
          <div className="rounded-xl border border-[#1E293B] bg-[#111827] py-16 px-6 text-center">
            <FileText size={28} className="mx-auto text-slate-600 mb-3" />
            <h3 className="text-base font-semibold text-slate-200">Trade Ledger Is Empty</h3>
            <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
              Zero sample trades are pre-loaded. Once your rules are configured, log your real executions to build your audited journal.
            </p>
            <button
              type="button"
              onClick={handlePrimaryLogAction}
              className="mt-5 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0EA5E9] hover:bg-[#38BDF8] text-[#090D16] text-xs font-semibold"
            >
              <Plus size={14} />
              <span>{isTradeLoggingLocked ? 'Start My Day' : 'Log First Execution'}</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            {/* Table */}
            <div className="xl:col-span-7 rounded-xl border border-[#1E293B] bg-[#111827] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#1E293B] text-xs font-medium text-slate-400">
                      <th className="py-3 px-4">Date</th>
                      <th className="py-3 px-3">Market</th>
                      <th className="py-3 px-3">Playbook</th>
                      <th className="py-3 px-3 text-right">Plan → Real R</th>
                      <th className="py-3 px-3">Grade</th>
                      <th className="py-3 px-4 text-right">Net PnL</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E293B] text-xs">
                    {filtered.map((t) => {
                      const isSelected = selectedTrade?.id === t.id;
                      const isViolation = t.audit.isRuleViolation;
                      const isMissed = t.outcome === 'MISSED';
                      return (
                        <tr
                          key={t.id}
                          onClick={() => setSelectedTradeId(t.id)}
                          className={`cursor-pointer transition-colors ${
                            isSelected ? 'bg-[#161F30]' : 'hover:bg-[#161F30]/50'
                          }`}
                        >
                          <td className="py-3 px-4 font-mono tabular-nums text-slate-300 whitespace-nowrap">
                            {t.dateTime.replace('T', ' ')}
                          </td>
                          <td className="py-3 px-3 font-mono font-semibold whitespace-nowrap">
                            <span className="text-slate-100">{t.market}</span>{' '}
                            <span
                              className={
                                t.direction === 'BUY' ? 'text-[#10B981]' : 'text-[#EF4444]'
                              }
                            >
                              {t.direction}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-slate-300 truncate max-w-[120px]">
                            {t.playbookName || 'Unassigned'}
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-300 whitespace-nowrap">
                            {isMissed
                              ? `${t.plannedRR.toFixed(1)}R (Missed)`
                              : `${t.plannedRR.toFixed(1)} → ${t.realizedRR.toFixed(1)}`}
                          </td>
                          <td className="py-3 px-3 font-mono font-bold whitespace-nowrap">
                            <span
                              className={
                                isMissed
                                  ? 'text-amber-300'
                                  : isViolation
                                  ? 'text-[#EF4444]'
                                  : t.audit.grade === 'A+' || t.audit.grade === 'A'
                                  ? 'text-[#10B981]'
                                  : 'text-[#38BDF8]'
                              }
                            >
                              {t.audit.grade}
                            </span>
                            {t.audit.hasEarlyExitLeak && (
                              <span
                                className="ml-1.5 text-[10px] text-amber-400"
                                title={t.audit.earlyExitLeakReason}
                              >
                                [LEAK]
                              </span>
                            )}
                          </td>
                          <td
                            className={`py-3 px-4 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                              isMissed
                                ? 'text-slate-500'
                                : t.netPnl >= 0
                                ? 'text-[#10B981]'
                                : 'text-[#EF4444]'
                            }`}
                          >
                            {isMissed
                              ? 'MISSED'
                              : `${t.netPnl >= 0 ? '+' : '-'}$${Math.abs(t.netPnl).toFixed(2)}`}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Detail Inspector */}
            <div className="xl:col-span-5 rounded-xl border border-[#1E293B] bg-[#111827] p-6 space-y-5">
              {selectedTrade ? (
                <>
                  <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#1E293B]">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold font-mono text-slate-100">
                          {selectedTrade.market} {selectedTrade.direction}
                        </h3>
                        <span className="text-slate-600" aria-hidden="true">·</span>
                        <span
                          className={`font-mono text-xs font-bold ${
                            selectedTrade.outcome === 'MISSED'
                              ? 'text-amber-300'
                              : selectedTrade.audit.isRuleViolation
                              ? 'text-[#EF4444]'
                              : 'text-[#10B981]'
                          }`}
                        >
                          {selectedTrade.audit.grade}
                        </span>
                      </div>
                      <div className="text-xs text-slate-400 font-mono mt-1">
                        {selectedTrade.dateTime.replace('T', ' ')} · {selectedTrade.session} ·{' '}
                        {selectedTrade.accountName}
                      </div>
                      <div className="text-xs text-[#38BDF8] mt-1">
                        Playbook: {selectedTrade.playbookName || 'Unassigned'}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onEditTrade(selectedTrade)}
                        className="p-2 rounded-lg border border-[#1E293B] text-slate-300 hover:text-[#38BDF8] hover:border-[#0EA5E9]/50"
                        title="Edit trade"
                      >
                        <Edit3 size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          deleteTrade(selectedTrade.id);
                          setSelectedTradeId(null);
                        }}
                        className="p-2 rounded-lg border border-[#1E293B] text-slate-400 hover:text-[#EF4444] hover:border-red-500/40"
                        title="Delete trade"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>

                  {/* Price & R Levels */}
                  <div className="grid grid-cols-5 gap-2 text-xs font-mono">
                    <div>
                      <div className="text-slate-500">Entry</div>
                      <div className="text-slate-100 font-semibold mt-0.5 tabular-nums">
                        {selectedTrade.entryPrice}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">SL</div>
                      <div className="text-[#EF4444] font-semibold mt-0.5 tabular-nums">
                        {selectedTrade.stopLoss}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">TP</div>
                      <div className="text-[#10B981] font-semibold mt-0.5 tabular-nums">
                        {selectedTrade.takeProfit}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">Plan R</div>
                      <div className="text-slate-200 font-semibold mt-0.5 tabular-nums">
                        {selectedTrade.plannedRR.toFixed(2)}R
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">Real R</div>
                      <div
                        className={`font-semibold mt-0.5 tabular-nums ${
                          selectedTrade.audit.hasEarlyExitLeak
                            ? 'text-amber-400'
                            : 'text-[#38BDF8]'
                        }`}
                      >
                        {selectedTrade.realizedRR.toFixed(2)}R
                      </div>
                    </div>
                  </div>

                  {/* Early-Exit / R-Leak Warning */}
                  {selectedTrade.audit.hasEarlyExitLeak &&
                    selectedTrade.audit.earlyExitLeakReason && (
                      <div className="p-3.5 rounded-lg border border-amber-500/40 bg-amber-950/20 flex items-start gap-2.5">
                        <AlertTriangle size={15} className="text-amber-400 shrink-0 mt-0.5" />
                        <div className="text-xs text-amber-300">
                          {selectedTrade.audit.earlyExitLeakReason}
                        </div>
                      </div>
                    )}

                  {/* Broken Rules Highlight if Violation */}
                  {selectedTrade.audit.isRuleViolation && (
                    <div className="p-4 rounded-lg border border-red-500/40 bg-red-950/20 space-y-1.5">
                      <div className="text-xs font-semibold text-[#EF4444]">
                        Disqualification Breakdown (Locked Grade F)
                      </div>
                      {selectedTrade.audit.hardRuleFailures.map((f, i) => (
                        <div key={i} className="text-xs text-red-300">
                          • Hard Rule Failed: {f}
                        </div>
                      ))}
                      {selectedTrade.audit.numericLimitBreaches.map((b, i) => (
                        <div key={i} className="text-xs text-red-300">
                          • Limit Breached: {b}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Mistake Tags */}
                  {selectedTrade.mistakeTags.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                        Mistake Tags
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {selectedTrade.mistakeTags.map((tag) => (
                          <span
                            key={tag}
                            className="px-2.5 py-1 rounded border border-amber-500/40 bg-amber-500/10 text-xs text-amber-300"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Checklist Verification List */}
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                      Rule-by-Rule Evaluation ({selectedTrade.audit.weightedScorePct.toFixed(1)}%)
                    </div>
                    <div className="space-y-1.5">
                      {selectedTrade.checklistResponses.map((cr) => (
                        <div
                          key={cr.ruleId}
                          className="flex items-center justify-between gap-2 text-xs py-1.5 border-b border-[#1E293B] last:border-b-0"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            {cr.passed ? (
                              <CheckCircle2 size={14} className="text-[#10B981] shrink-0" />
                            ) : (
                              <XCircle size={14} className="text-[#EF4444] shrink-0" />
                            )}
                            <span className="text-slate-200 truncate">{cr.label}</span>
                          </div>
                          <span className="font-mono text-[11px] text-slate-500 shrink-0">
                            {cr.isHardRule ? 'HARD' : `${cr.weight} pts`}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Before & After Screenshots */}
                  {(selectedTrade.beforeScreenshotId || selectedTrade.afterScreenshotId) && (
                    <div className="space-y-2">
                      <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                        Before &amp; After Chart Screenshots
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {selectedTrade.beforeScreenshotId && (
                          <div>
                            <div className="text-[11px] font-mono text-slate-500 mb-1">Before</div>
                            <StoredImage
                              imageId={selectedTrade.beforeScreenshotId}
                              alt="Before trade chart"
                              className="w-full h-36 object-cover rounded-lg"
                            />
                          </div>
                        )}
                        {selectedTrade.afterScreenshotId && (
                          <div>
                            <div className="text-[11px] font-mono text-slate-500 mb-1">After</div>
                            <StoredImage
                              imageId={selectedTrade.afterScreenshotId}
                              alt="After trade chart"
                              className="w-full h-36 object-cover rounded-lg"
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Execution Notes */}
                  {selectedTrade.executionNotes && (
                    <div>
                      <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">
                        Execution Notes
                      </div>
                      <p className="text-xs leading-relaxed text-slate-300 whitespace-pre-wrap">
                        {selectedTrade.executionNotes}
                      </p>
                    </div>
                  )}
                </>
              ) : (
                <div className="py-12 text-center text-xs text-slate-500">
                  Select a trade from the ledger to inspect its rule audit.
                </div>
              )}
            </div>
          </div>
        )
      ) : (
        /* VIEW MODE 2: TRADEZELLA-STYLE MONTHLY P&L CALENDAR */
        <div className="space-y-6">
          <div className="rounded-xl border border-[#1E293B] bg-[#111827] p-6 space-y-5">
            {/* Month Header & Monthly Stats Strip */}
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handlePrevMonth}
                  className="p-2 rounded-lg border border-[#1E293B] bg-[#090D16] text-slate-300 hover:border-[#0EA5E9]"
                >
                  <ChevronLeft size={16} />
                </button>
                <h2 className="text-base font-bold font-mono text-slate-100 min-w-[170px] text-center">
                  {calendarData.monthLabel}
                </h2>
                <button
                  type="button"
                  onClick={handleNextMonth}
                  className="p-2 rounded-lg border border-[#1E293B] bg-[#090D16] text-slate-300 hover:border-[#0EA5E9]"
                >
                  <ChevronRight size={16} />
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-6 font-mono text-xs">
                <div>
                  <span className="text-slate-500">Monthly Net PnL: </span>
                  <strong
                    className={`tabular-nums ${
                      calendarData.monthlyPnl >= 0 ? 'text-[#10B981]' : 'text-[#EF4444]'
                    }`}
                  >
                    {calendarData.monthlyPnl >= 0 ? '+' : '-'}$
                    {Math.abs(calendarData.monthlyPnl).toFixed(2)}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500">Green Days: </span>
                  <strong className="text-slate-200 tabular-nums">
                    {calendarData.greenDays}/{calendarData.tradingDays}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500">Rule Violations: </span>
                  <strong
                    className={
                      calendarData.monthlyViolations > 0 ? 'text-[#EF4444]' : 'text-[#10B981]'
                    }
                  >
                    {calendarData.monthlyViolations}
                  </strong>
                </div>
              </div>
            </div>

            {/* Calendar Grid */}
            <div className="grid grid-cols-7 gap-2">
              {WEEKDAYS.map((wd) => (
                <div
                  key={wd}
                  className="py-2 text-center text-xs font-mono font-semibold text-slate-500 uppercase"
                >
                  {wd}
                </div>
              ))}

              {calendarData.cells.map((cell, idx) => {
                if (!cell.dayNum || !cell.dateStr) {
                  return (
                    <div
                      key={`empty-${idx}`}
                      className="min-h-[96px] rounded-lg border border-[#1E293B]/40 bg-[#090D16]/30"
                    />
                  );
                }

                const s = cell.summary;
                const hasExec = s && s.executedCount > 0;
                const isSelected = selectedCalendarDay === cell.dateStr;
                const hasViolation = Boolean(s && s.violationsCount > 0);
                const cellTone = !hasExec
                  ? 'border-[#1E293B] bg-[#090D16]'
                  : s.netPnl > 0
                  ? 'border-emerald-500/40 bg-emerald-950/20'
                  : s.netPnl < 0
                  ? 'border-red-500/40 bg-red-950/20'
                  : 'border-[#0EA5E9]/40 bg-[#0EA5E9]/10';

                return (
                  <button
                    key={cell.dateStr}
                    type="button"
                    onClick={() => setSelectedCalendarDay(cell.dateStr)}
                    className={`min-h-[96px] p-2.5 rounded-lg border text-left flex flex-col justify-between transition-colors ${cellTone} ${
                      isSelected ? 'ring-2 ring-[#38BDF8]' : 'hover:border-[#0EA5E9]/60'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <span className="text-xs font-mono font-semibold text-slate-300">
                        {cell.dayNum}
                      </span>
                      {hasViolation && (
                        <span
                          className="text-[10px] font-mono font-bold text-[#EF4444]"
                          title={`${s?.violationsCount} rule violation(s)`}
                        >
                          {s?.violationsCount}F
                        </span>
                      )}
                    </div>

                    {hasExec ? (
                      <div className="space-y-0.5">
                        <div
                          className={`text-xs font-mono font-bold tabular-nums ${
                            s.netPnl >= 0 ? 'text-[#10B981]' : 'text-[#EF4444]'
                          }`}
                        >
                          {s.netPnl >= 0 ? '+' : '-'}${Math.abs(s.netPnl).toFixed(0)}
                        </div>
                        <div className="text-[10px] font-mono text-slate-400">
                          {s.executedCount} {s.executedCount === 1 ? 'trade' : 'trades'}
                        </div>
                      </div>
                    ) : s && s.missedCount > 0 ? (
                      <div className="text-[10px] font-mono text-amber-400">
                        {s.missedCount} missed
                      </div>
                    ) : (
                      <div className="text-[10px] font-mono text-slate-600">—</div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Day Drilldown Panel */}
          {selectedCalendarDay && (
            <div className="rounded-xl border border-[#1E293B] bg-[#111827] p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E293B] pb-3">
                <div>
                  <h3 className="text-sm font-bold font-mono text-slate-100">
                    Session Breakdown — {selectedCalendarDay}
                  </h3>
                  {selectedDaySession && (
                    <p className="text-xs text-slate-400 mt-0.5">
                      Pre-Market Ritual ({selectedDaySession.session} · Readiness{' '}
                      {selectedDaySession.mentalReadinessScore}/5): {selectedDaySession.htfBiasNotes}
                    </p>
                  )}
                </div>
                <span className="text-xs font-mono text-slate-400">
                  {selectedDayTrades.length} entries
                </span>
              </div>

              {selectedDayTrades.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-500">
                  No trades logged on {selectedCalendarDay}.
                </div>
              ) : (
                <div className="divide-y divide-[#1E293B]">
                  {selectedDayTrades.map((t) => (
                    <div
                      key={t.id}
                      className="py-3 flex flex-wrap items-center justify-between gap-4 text-xs"
                    >
                      <div>
                        <div className="flex items-center gap-2 font-mono">
                          <span className="font-bold text-slate-100">
                            {t.market} {t.direction}
                          </span>
                          <span className="text-slate-600" aria-hidden="true">·</span>
                          <span className="text-slate-400">{t.playbookName || 'Unassigned'}</span>
                          <span className="text-slate-600" aria-hidden="true">·</span>
                          <span
                            className={
                              t.outcome === 'MISSED'
                                ? 'text-amber-300 font-semibold'
                                : t.audit.isRuleViolation
                                ? 'text-[#EF4444] font-bold'
                                : 'text-[#10B981] font-bold'
                            }
                          >
                            {t.audit.grade}
                          </span>
                          {t.audit.hasEarlyExitLeak && (
                            <span className="text-amber-400 font-semibold">Early-Exit Leak</span>
                          )}
                        </div>
                        {t.mistakeTags.length > 0 && (
                          <div className="text-[11px] text-amber-300 mt-0.5">
                            Tags: {t.mistakeTags.join(', ')}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-3">
                        <span
                          className={`font-mono font-bold tabular-nums ${
                            t.outcome === 'MISSED'
                              ? 'text-slate-500'
                              : t.netPnl >= 0
                              ? 'text-[#10B981]'
                              : 'text-[#EF4444]'
                          }`}
                        >
                          {t.outcome === 'MISSED'
                            ? 'MISSED'
                            : `${t.netPnl >= 0 ? '+' : '-'}$${Math.abs(t.netPnl).toFixed(2)}`}
                        </span>
                        <button
                          type="button"
                          onClick={() => onEditTrade(t)}
                          className="px-2.5 py-1 rounded border border-[#1E293B] text-slate-300 hover:border-[#0EA5E9]"
                        >
                          Inspect / Edit
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
