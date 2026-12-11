import React, { useState, useMemo } from 'react';
import { AlertTriangle, Plus, Trash2, Trophy, X } from 'lucide-react';
import { useTradingStore } from '../../context/TradingStoreContext.tsx';
import { computePropChallengeMetrics } from '../../utils/gradingEngine.ts';

export const PropChallengesView: React.FC = () => {
  const { propChallenges, trades, addPropChallenge, updatePropChallenge, deletePropChallenge } =
    useTradingStore();

  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [firmName, setFirmName] = useState('');
  const [startingBalance, setStartingBalance] = useState('100000');
  const [dailyDrawdownLimitPct, setDailyDrawdownLimitPct] = useState('5');
  const [maxDrawdownLimitPct, setMaxDrawdownLimitPct] = useState('10');
  const [drawdownType, setDrawdownType] = useState<'static' | 'trailing'>('static');
  const [consistencyCapPct, setConsistencyCapPct] = useState('30');
  const [profitTargetPct, setProfitTargetPct] = useState('8');

  const computedList = useMemo(
    () => propChallenges.map((c) => computePropChallengeMetrics(c, trades)),
    [propChallenges, trades]
  );

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    addPropChallenge({
      name: name.trim(),
      firmName: firmName.trim() || 'Prop Firm',
      startingBalance: Number(startingBalance) || 100000,
      dailyDrawdownLimitPct: Number(dailyDrawdownLimitPct) || 5,
      maxDrawdownLimitPct: Number(maxDrawdownLimitPct) || 10,
      drawdownType,
      consistencyCapPct: Number(consistencyCapPct) || 30,
      profitTargetPct: Number(profitTargetPct) || 8,
      status: 'active',
    });
    setName('');
    setFirmName('');
    setShowForm(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-100">
            Offline Prop Firm Challenge Tracker
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Track balance, daily &amp; trailing drawdown cushions, consistency rules, and profit targets strictly from linked trades
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowForm((s) => !s)}
          className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0EA5E9] hover:bg-[#38BDF8] text-[#090D16] text-xs font-semibold"
        >
          <Plus size={14} />
          <span>New Prop Challenge</span>
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleCreate}
          className="rounded-xl border border-[#1E293B] bg-[#111827] p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-100">Add Prop Challenge Account</h3>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="text-slate-400 hover:text-slate-200"
            >
              <X size={16} />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">
                Challenge Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. 100K Phase 1"
                className="w-full px-3 py-2 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs text-slate-100"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">
                Prop Firm
              </label>
              <input
                type="text"
                value={firmName}
                onChange={(e) => setFirmName(e.target.value)}
                placeholder="e.g. FTMO / Alpha / Topstep"
                className="w-full px-3 py-2 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">
                Starting Balance ($)
              </label>
              <input
                type="number"
                step="100"
                value={startingBalance}
                onChange={(e) => setStartingBalance(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs font-mono text-slate-100"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">
                Drawdown Calculation
              </label>
              <select
                value={drawdownType}
                onChange={(e) => setDrawdownType(e.target.value as 'static' | 'trailing')}
                className="w-full px-3 py-2 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs text-slate-100"
              >
                <option value="static">Static (Initial Balance)</option>
                <option value="trailing">Trailing (High Water Mark)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">
                Daily Drawdown Limit (%)
              </label>
              <input
                type="number"
                step="0.1"
                value={dailyDrawdownLimitPct}
                onChange={(e) => setDailyDrawdownLimitPct(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs font-mono text-slate-100"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">
                Max Drawdown Limit (%)
              </label>
              <input
                type="number"
                step="0.1"
                value={maxDrawdownLimitPct}
                onChange={(e) => setMaxDrawdownLimitPct(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs font-mono text-slate-100"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">
                Consistency Cap (%)
              </label>
              <input
                type="number"
                step="1"
                value={consistencyCapPct}
                onChange={(e) => setConsistencyCapPct(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs font-mono text-slate-100"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">
                Profit Target (%)
              </label>
              <input
                type="number"
                step="0.5"
                value={profitTargetPct}
                onChange={(e) => setProfitTargetPct(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs font-mono text-slate-100"
                required
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 rounded-lg border border-[#1E293B] text-xs text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#0EA5E9] hover:bg-[#38BDF8] text-[#090D16] text-xs font-semibold"
            >
              Create Challenge
            </button>
          </div>
        </form>
      )}

      {computedList.length === 0 ? (
        <div className="rounded-xl border border-[#1E293B] bg-[#111827] py-16 px-6 text-center">
          <Trophy size={28} className="mx-auto text-slate-600 mb-3" />
          <h3 className="text-base font-semibold text-slate-200">
            No Prop Challenges Configured
          </h3>
          <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
            Add your prop firm evaluation or funded account with your exact daily loss limit, max drawdown, consistency cap, and profit target.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {computedList.map((m) => {
            const c = m.challenge;
            return (
              <div
                key={c.id}
                className="rounded-xl border border-[#1E293B] bg-[#111827] p-6 space-y-5"
              >
                <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#1E293B]">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-bold text-slate-100">{c.name}</h3>
                      <span className="text-slate-600" aria-hidden="true">·</span>
                      <span className="text-xs text-slate-400">{c.firmName}</span>
                    </div>
                    <div className="text-xs font-mono text-slate-500 mt-1">
                      {c.drawdownType === 'trailing' ? 'Trailing DD' : 'Static DD'} ·{' '}
                      {m.linkedTradesCount} linked trades
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      value={c.status}
                      onChange={(e) =>
                        updatePropChallenge(c.id, {
                          status: e.target.value as 'active' | 'passed' | 'failed',
                        })
                      }
                      className="px-2.5 py-1 rounded border border-[#1E293B] bg-[#090D16] text-xs font-mono text-slate-200"
                    >
                      <option value="active">Active</option>
                      <option value="passed">Passed</option>
                      <option value="failed">Failed</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => deletePropChallenge(c.id)}
                      className="p-1.5 text-slate-500 hover:text-[#EF4444]"
                      title="Delete challenge"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                {/* Primary Metrics */}
                <div className="grid grid-cols-3 gap-4 font-mono">
                  <div>
                    <div className="text-[11px] text-slate-500">Current Balance</div>
                    <div className="text-lg font-bold text-slate-100 tabular-nums mt-0.5">
                      ${m.currentBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">Net Profit</div>
                    <div
                      className={`text-lg font-bold tabular-nums mt-0.5 ${
                        m.netProfit >= 0 ? 'text-[#10B981]' : 'text-[#EF4444]'
                      }`}
                    >
                      {m.netProfit >= 0 ? '+' : '-'}${Math.abs(m.netProfit).toFixed(2)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">Consistency</div>
                    <div
                      className={`text-lg font-bold tabular-nums mt-0.5 ${
                        m.isConsistencyBreached ? 'text-[#EF4444]' : 'text-[#38BDF8]'
                      }`}
                    >
                      {m.consistencyScorePct.toFixed(1)}%
                      <span className="text-[11px] font-normal text-slate-500">
                        /{c.consistencyCapPct}%
                      </span>
                    </div>
                  </div>
                </div>

                {/* Progress Meters */}
                <div className="space-y-3 text-xs">
                  <div>
                    <div className="flex justify-between font-mono mb-1">
                      <span className="text-slate-400">
                        Profit Target ({c.profitTargetPct}% · ${m.profitTargetAmount.toFixed(0)})
                      </span>
                      <span className="text-[#10B981] tabular-nums">
                        {m.profitProgressPct.toFixed(1)}%
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[#090D16] border border-[#1E293B] overflow-hidden">
                      <div
                        className="h-full bg-[#10B981]"
                        style={{ width: `${Math.min(100, m.profitProgressPct)}%` }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between font-mono mb-1">
                      <span className="text-slate-400">
                        Daily DD Used (${m.dailyDrawdownLimitAmount.toFixed(0)} max/day)
                      </span>
                      <span
                        className={`tabular-nums ${
                          m.isDailyDrawdownBreached ? 'text-[#EF4444]' : 'text-slate-300'
                        }`}
                      >
                        {m.todayDrawdownUsedPct.toFixed(1)}% today
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[#090D16] border border-[#1E293B] overflow-hidden">
                      <div
                        className={
                          m.todayDrawdownUsedPct >= 80 ? 'h-full bg-[#EF4444]' : 'h-full bg-[#0EA5E9]'
                        }
                        style={{ width: `${Math.min(100, m.todayDrawdownUsedPct)}%` }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between font-mono mb-1">
                      <span className="text-slate-400">
                        Max DD Used (${m.maxDrawdownLimitAmount.toFixed(0)} limit)
                      </span>
                      <span
                        className={`tabular-nums ${
                          m.isMaxDrawdownBreached ? 'text-[#EF4444]' : 'text-slate-300'
                        }`}
                      >
                        {m.maxDrawdownUsedPct.toFixed(1)}% (${m.currentDrawdownAmount.toFixed(0)})
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[#090D16] border border-[#1E293B] overflow-hidden">
                      <div
                        className={
                          m.maxDrawdownUsedPct >= 75 ? 'h-full bg-[#EF4444]' : 'h-full bg-[#38BDF8]'
                        }
                        style={{ width: `${Math.min(100, m.maxDrawdownUsedPct)}%` }}
                      />
                    </div>
                  </div>
                </div>

                {(m.isConsistencyBreached || m.isDailyDrawdownBreached || m.isMaxDrawdownBreached) && (
                  <div className="p-3 rounded-lg border border-red-500/40 bg-red-950/20 text-xs text-red-300 flex items-center gap-2">
                    <AlertTriangle size={14} className="text-[#EF4444] shrink-0" />
                    <span>
                      {m.isMaxDrawdownBreached
                        ? 'Maximum drawdown limit breached.'
                        : m.isDailyDrawdownBreached
                        ? 'Daily drawdown limit breached.'
                        : `Single-day consistency cap (${c.consistencyCapPct}%) exceeded.`}
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
