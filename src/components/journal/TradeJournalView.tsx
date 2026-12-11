import React, { useMemo, useState } from 'react';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Copy,
  Edit3,
  FileText,
  List,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { TradeRecord } from '../../types/trading.ts';
import { useTradingStore } from '../../context/TradingStoreContext.tsx';
import { StoredImage } from '../common/StoredImage.tsx';
import { CsvImportModal } from './CsvImportModal.tsx';

interface TradeJournalViewProps {
  onOpenNewTrade: () => void;
  onEditTrade: (trade: TradeRecord) => void;
}

type JournalViewMode = 'ledger' | 'calendar';
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const TradeJournalView: React.FC<TradeJournalViewProps> = ({
  onOpenNewTrade,
  onEditTrade,
}) => {
  const { trades, allMarkets, saveTrade, deleteTrade } = useTradingStore();

  const [viewMode, setViewMode] = useState<JournalViewMode>('ledger');
  const [csvImportOpen, setCsvImportOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [marketFilter, setMarketFilter] = useState('ALL');
  const [outcomeFilter, setOutcomeFilter] = useState('ALL');
  const [selectedTradeId, setSelectedTradeId] = useState<string | null>(null);

  // Calendar State
  const now = new Date();
  const [calYear, setCalYear] = useState(now.getFullYear());
  const [calMonth, setCalMonth] = useState(now.getMonth());
  const [selectedCalendarDay, setSelectedCalendarDay] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return trades
      .filter((t) => {
        if (t.outcome === 'MISSED') return false;
        if (marketFilter !== 'ALL' && t.market !== marketFilter) return false;
        if (outcomeFilter !== 'ALL' && t.outcome !== outcomeFilter) return false;
        if (q) {
          const hay = `${t.market} ${t.accountName} ${t.session} ${t.playbookName} ${t.executionNotes}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.dateTime.localeCompare(a.dateTime));
  }, [trades, search, marketFilter, outcomeFilter]);

  const selectedTrade = useMemo(
    () =>
      filtered.find((t) => t.id === selectedTradeId) ||
      trades.find((t) => t.id === selectedTradeId) ||
      filtered[0] ||
      null,
    [filtered, trades, selectedTradeId]
  );

  const calendarData = useMemo(() => {
    const monthPrefix = `${calYear}-${String(calMonth + 1).padStart(2, '0')}`;
    const dayMap = new Map<string, { netPnl: number; count: number; trades: TradeRecord[] }>();

    trades.forEach((t) => {
      if (t.outcome === 'MISSED') return;
      const d = t.dateTime.slice(0, 10);
      if (!d.startsWith(monthPrefix)) return;
      const prev = dayMap.get(d) || { netPnl: 0, count: 0, trades: [] };
      prev.netPnl += t.netPnl;
      prev.count += 1;
      prev.trades.push(t);
      dayMap.set(d, prev);
    });

    const firstDayOfWeek = new Date(calYear, calMonth, 1).getDay();
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();

    const cells: {
      dayNum: number | null;
      dateStr: string | null;
      summary: { netPnl: number; count: number; trades: TradeRecord[] } | null;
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
    dayMap.forEach((info) => {
      tradingDays += 1;
      monthlyPnl += info.netPnl;
      if (info.netPnl > 0) greenDays += 1;
    });

    const monthLabel = new Date(calYear, calMonth, 1).toLocaleDateString(undefined, {
      month: 'long',
      year: 'numeric',
    });

    return { monthLabel, cells, monthlyPnl, tradingDays, greenDays };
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
      .filter((t) => t.outcome !== 'MISSED' && t.dateTime.slice(0, 10) === selectedCalendarDay)
      .sort((a, b) => b.dateTime.localeCompare(a.dateTime));
  }, [trades, selectedCalendarDay]);

  const handleCloneTrade = (t: TradeRecord) => {
    const cloned = saveTrade({
      dateTime: t.dateTime,
      market: t.market,
      session: t.session,
      direction: t.direction,
      entryPrice: t.entryPrice,
      stopLoss: t.stopLoss,
      takeProfit: t.takeProfit,
      lotSize: t.lotSize,
      plannedRR: t.plannedRR,
      realizedRR: t.realizedRR,
      riskPercent: t.riskPercent,
      accountId: t.accountId,
      accountName: t.accountName,
      playbookId: t.playbookId,
      playbookName: t.playbookName,
      mistakeTags: [],
      checklistResponses: [],
      outcome: t.outcome,
      netPnl: t.netPnl,
      executionNotes: t.executionNotes,
    });
    setSelectedTradeId(cloned.id);
  };

  return (
    <div className="space-y-6">
      {/* Top Toolbar */}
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
            <span>Trades</span>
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
            <span>P&amp;L Calendar</span>
          </button>
        </div>

        {viewMode === 'ledger' && (
          <div className="flex flex-wrap items-center gap-2 flex-1 justify-end">
            <div className="relative flex-1 min-w-[160px] max-w-xs">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search pair, setup, notes..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-[#0EA5E9]"
              />
            </div>

            <select
              value={marketFilter}
              onChange={(e) => setMarketFilter(e.target.value)}
              className="px-2.5 py-2 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs font-mono text-slate-200"
            >
              <option value="ALL">All Markets</option>
              {allMarkets.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>

            <select
              value={outcomeFilter}
              onChange={(e) => setOutcomeFilter(e.target.value)}
              className="px-2.5 py-2 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs font-mono text-slate-200"
            >
              <option value="ALL">All Outcomes</option>
              <option value="WIN">Wins</option>
              <option value="LOSS">Losses</option>
              <option value="BE">Break-Even</option>
            </select>
          </div>
        )}

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setCsvImportOpen(true)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#1E293B] bg-[#090D16] hover:border-[#0EA5E9]/60 text-xs font-medium text-slate-200 whitespace-nowrap"
          >
            <Upload size={13} className="text-[#38BDF8]" />
            <span>Import CSV</span>
          </button>

          <button
            type="button"
            onClick={onOpenNewTrade}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0EA5E9] hover:bg-[#38BDF8] text-[#090D16] text-xs font-semibold whitespace-nowrap"
          >
            <Plus size={14} />
            <span>Log Trade</span>
          </button>
        </div>
      </div>

      {/* VIEW MODE 1: TRADE LEDGER */}
      {viewMode === 'ledger' ? (
        filtered.length === 0 ? (
          <div className="rounded-xl border border-[#1E293B] bg-[#111827] py-16 px-6 text-center">
            <FileText size={28} className="mx-auto text-slate-600 mb-3" />
            <h3 className="text-base font-semibold text-slate-200">
              {trades.length === 0 ? 'No Trades Yet' : 'No Matching Trades'}
            </h3>
            <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
              {trades.length === 0
                ? 'Log your first trade manually or import a broker CSV.'
                : 'Try adjusting your search or filter selections.'}
            </p>
            {trades.length === 0 && (
              <button
                type="button"
                onClick={onOpenNewTrade}
                className="mt-5 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0EA5E9] hover:bg-[#38BDF8] text-[#090D16] text-xs font-semibold"
              >
                <Plus size={14} />
                <span>Log First Trade</span>
              </button>
            )}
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
                      <th className="py-3 px-3">Setup</th>
                      <th className="py-3 px-3 text-right">R:R</th>
                      <th className="py-3 px-3">Result</th>
                      <th className="py-3 px-4 text-right">Net PnL</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E293B] text-xs">
                    {filtered.map((t) => {
                      const isSelected = selectedTrade?.id === t.id;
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
                            {t.playbookName || 'General'}
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-300">
                            {t.plannedRR.toFixed(2)}R
                          </td>
                          <td
                            className={`py-3 px-3 font-mono font-bold ${
                              t.outcome === 'WIN'
                                ? 'text-[#10B981]'
                                : t.outcome === 'LOSS'
                                ? 'text-[#EF4444]'
                                : 'text-[#38BDF8]'
                            }`}
                          >
                            {t.outcome}
                          </td>
                          <td
                            className={`py-3 px-4 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                              t.netPnl >= 0 ? 'text-[#10B981]' : 'text-[#EF4444]'
                            }`}
                          >
                            {t.netPnl >= 0 ? '+' : '-'}${Math.abs(t.netPnl).toFixed(2)}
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
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-bold font-mono text-slate-100">
                          {selectedTrade.market} {selectedTrade.direction}
                        </h3>
                        <span className="text-slate-600" aria-hidden="true">·</span>
                        <span
                          className={`font-mono text-xs font-bold ${
                            selectedTrade.outcome === 'WIN'
                              ? 'text-[#10B981]'
                              : selectedTrade.outcome === 'LOSS'
                              ? 'text-[#EF4444]'
                              : 'text-[#38BDF8]'
                          }`}
                        >
                          {selectedTrade.outcome}
                        </span>
                      </div>
                      <div className="text-xs text-slate-400 font-mono mt-1">
                        {selectedTrade.dateTime.replace('T', ' ')} · {selectedTrade.session} ·{' '}
                        {selectedTrade.accountName}
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400 mt-1">
                        <span className="text-[#38BDF8]">
                          Setup: {selectedTrade.playbookName || 'General'}
                        </span>
                        {selectedTrade.lotSize && (
                          <span className="font-mono">Lots: {selectedTrade.lotSize}</span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleCloneTrade(selectedTrade)}
                        className="p-2 rounded-lg border border-[#1E293B] text-slate-300 hover:text-[#38BDF8] hover:border-[#0EA5E9]/50"
                        title="Duplicate trade"
                      >
                        <Copy size={14} />
                      </button>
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

                  {/* Price & Risk Levels */}
                  <div className="grid grid-cols-4 gap-3 text-xs font-mono">
                    <div>
                      <div className="text-slate-500">Entry</div>
                      <div className="text-slate-100 font-semibold mt-0.5 tabular-nums">
                        {selectedTrade.entryPrice || '—'}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">Stop Loss</div>
                      <div className="text-[#EF4444] font-semibold mt-0.5 tabular-nums">
                        {selectedTrade.stopLoss || '—'}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">Take Profit</div>
                      <div className="text-[#10B981] font-semibold mt-0.5 tabular-nums">
                        {selectedTrade.takeProfit || '—'}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">R:R / Risk</div>
                      <div className="text-[#38BDF8] font-semibold mt-0.5 tabular-nums">
                        {selectedTrade.plannedRR.toFixed(2)}R ({selectedTrade.riskPercent}%)
                      </div>
                    </div>
                  </div>

                  {/* Screenshot */}
                  {(selectedTrade.beforeScreenshotId || selectedTrade.afterScreenshotId) && (
                    <div className="space-y-2">
                      <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                        Chart Screenshot
                      </div>
                      <StoredImage
                        imageId={
                          selectedTrade.beforeScreenshotId || selectedTrade.afterScreenshotId
                        }
                        alt={`${selectedTrade.market} chart screenshot`}
                        className="w-full h-48 object-cover rounded-lg"
                      />
                    </div>
                  )}

                  {/* Trade Notes */}
                  {selectedTrade.executionNotes && (
                    <div>
                      <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">
                        Trade Notes
                      </div>
                      <p className="text-xs leading-relaxed text-slate-300 whitespace-pre-wrap">
                        {selectedTrade.executionNotes}
                      </p>
                    </div>
                  )}
                </>
              ) : (
                <div className="py-12 text-center text-xs text-slate-500">
                  Select a trade to view its details.
                </div>
              )}
            </div>
          </div>
        )
      ) : (
        /* VIEW MODE 2: CLEAN 7-COLUMN MONTHLY P&L CALENDAR */
        <div className="space-y-6">
          <div className="rounded-xl border border-[#1E293B] bg-[#111827] p-6 space-y-5">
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
                  <span className="text-slate-500">Monthly PnL: </span>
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
              </div>
            </div>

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
                      className="min-h-[88px] rounded-lg border border-[#1E293B]/40 bg-[#090D16]/30"
                    />
                  );
                }

                const s = cell.summary;
                const hasExec = s && s.count > 0;
                const isSelected = selectedCalendarDay === cell.dateStr;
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
                    className={`min-h-[88px] p-2.5 rounded-lg border text-left flex flex-col justify-between transition-colors ${cellTone} ${
                      isSelected ? 'ring-2 ring-[#38BDF8]' : 'hover:border-[#0EA5E9]/60'
                    }`}
                  >
                    <span className="text-xs font-mono font-semibold text-slate-300">
                      {cell.dayNum}
                    </span>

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
                          {s.count} {s.count === 1 ? 'trade' : 'trades'}
                        </div>
                      </div>
                    ) : (
                      <div className="text-[10px] font-mono text-slate-600">—</div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {selectedCalendarDay && (
            <div className="rounded-xl border border-[#1E293B] bg-[#111827] p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-[#1E293B] pb-3">
                <h3 className="text-sm font-bold font-mono text-slate-100">
                  Trades on {selectedCalendarDay}
                </h3>
                <span className="text-xs font-mono text-slate-400">
                  {selectedDayTrades.length} trades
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
                      <div className="flex items-center gap-2 font-mono">
                        <span className="font-bold text-slate-100">
                          {t.market} {t.direction}
                        </span>
                        <span className="text-slate-600">·</span>
                        <span className="text-slate-400">{t.playbookName || 'General'}</span>
                        <span className="text-slate-600">·</span>
                        <span
                          className={
                            t.outcome === 'WIN'
                              ? 'text-[#10B981] font-bold'
                              : t.outcome === 'LOSS'
                              ? 'text-[#EF4444] font-bold'
                              : 'text-[#38BDF8] font-bold'
                          }
                        >
                          {t.outcome}
                        </span>
                      </div>

                      <div className="flex items-center gap-3">
                        <span
                          className={`font-mono font-bold tabular-nums ${
                            t.netPnl >= 0 ? 'text-[#10B981]' : 'text-[#EF4444]'
                          }`}
                        >
                          {t.netPnl >= 0 ? '+' : '-'}${Math.abs(t.netPnl).toFixed(2)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onEditTrade(t)}
                          className="px-2.5 py-1 rounded border border-[#1E293B] text-slate-300 hover:border-[#0EA5E9]"
                        >
                          Edit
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

      <CsvImportModal isOpen={csvImportOpen} onClose={() => setCsvImportOpen(false)} />
    </div>
  );
};
