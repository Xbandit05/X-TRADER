import React, { useState } from 'react';
import { CheckCircle2, Lock, Sunrise, Trash2, Unlock } from 'lucide-react';
import { useTradingStore } from '../../context/TradingStoreContext.tsx';

export const DailySessionLockView: React.FC = () => {
  const {
    dailySessionLogs,
    todayDateStr,
    todaySessionLog,
    gradingConfig,
    updateGradingConfig,
    saveDailySessionLog,
    deleteDailySessionLog,
  } = useTradingStore();

  const [date, setDate] = useState(todayDateStr);
  const [session, setSession] = useState<'London' | 'New York' | 'Asian' | 'Custom'>('New York');
  const [htfBiasNotes, setHtfBiasNotes] = useState(todaySessionLog?.htfBiasNotes || '');
  const [maxDailyLossDollar, setMaxDailyLossDollar] = useState(
    todaySessionLog?.maxDailyLossDollar !== null && todaySessionLog?.maxDailyLossDollar !== undefined
      ? String(todaySessionLog.maxDailyLossDollar)
      : ''
  );
  const [maxDailyLossesCount, setMaxDailyLossesCount] = useState(
    todaySessionLog?.maxDailyLossesCount !== null &&
      todaySessionLog?.maxDailyLossesCount !== undefined
      ? String(todaySessionLog.maxDailyLossesCount)
      : ''
  );
  const [mentalReadinessScore, setMentalReadinessScore] = useState<number>(
    todaySessionLog?.mentalReadinessScore || 4
  );
  const [mentalChecks, setMentalChecks] = useState(
    todaySessionLog?.mentalChecks || {
      sleptWell: false,
      noRevengeUrge: false,
      rulesReviewed: false,
      acceptedRisk: false,
    }
  );
  const [readinessNote, setReadinessNote] = useState(todaySessionLog?.readinessNote || '');
  const [savedToast, setSavedToast] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    saveDailySessionLog({
      date,
      session,
      htfBiasNotes: htfBiasNotes.trim(),
      maxDailyLossDollar: maxDailyLossDollar.trim() ? Number(maxDailyLossDollar) : null,
      maxDailyLossesCount: maxDailyLossesCount.trim() ? Number(maxDailyLossesCount) : null,
      mentalReadinessScore,
      mentalChecks,
      readinessNote: readinessNote.trim(),
    });
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2500);
  };

  const allMentalChecked =
    mentalChecks.sleptWell &&
    mentalChecks.noRevengeUrge &&
    mentalChecks.rulesReviewed &&
    mentalChecks.acceptedRisk;

  return (
    <div className="space-y-6">
      {/* Strict Session Lock Toggle Bar */}
      <div className="rounded-xl border border-[#1E293B] bg-[#111827] p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          {gradingConfig.requireDailySessionLock ? (
            <Lock size={18} className="text-[#38BDF8] mt-0.5 shrink-0" />
          ) : (
            <Unlock size={18} className="text-slate-400 mt-0.5 shrink-0" />
          )}
          <div>
            <h2 className="text-base font-semibold text-slate-100">
              Strict Pre-Market Gate ("Start My Day")
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              When strict lock is enabled, the global <strong>Log Trade</strong> button remains locked each day until you complete your session bias, daily loss limit, and mental readiness check.
            </p>
          </div>
        </div>

        <label className="flex items-center gap-3 cursor-pointer shrink-0 px-4 py-2 rounded-lg border border-[#1E293B] bg-[#090D16]">
          <input
            type="checkbox"
            checked={gradingConfig.requireDailySessionLock}
            onChange={(e) =>
              updateGradingConfig({ requireDailySessionLock: e.target.checked })
            }
            className="h-4 w-4 rounded accent-[#0EA5E9]"
          />
          <span className="text-xs font-semibold text-slate-200">
            Require Daily Lock Before Logging Trades
          </span>
        </label>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Daily Ritual Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 rounded-xl border border-[#1E293B] bg-[#111827] p-6 space-y-5"
        >
          <div className="flex items-center justify-between border-b border-[#1E293B] pb-4">
            <div className="flex items-center gap-2">
              <Sunrise size={17} className="text-[#38BDF8]" />
              <h3 className="text-sm font-semibold text-slate-100">
                Daily Pre-Session Ritual
              </h3>
            </div>
            {savedToast && (
              <span className="text-xs font-medium text-[#10B981] flex items-center gap-1">
                <CheckCircle2 size={14} />
                <span>Session Unlocked &amp; Saved</span>
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Date</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs font-mono text-slate-100"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">
                Target Session
              </label>
              <select
                value={session}
                onChange={(e) =>
                  setSession(e.target.value as 'London' | 'New York' | 'Asian' | 'Custom')
                }
                className="w-full px-3 py-2 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs text-slate-100"
              >
                <option value="London">London Session</option>
                <option value="New York">New York Session</option>
                <option value="Asian">Asian Session</option>
                <option value="Custom">Custom Window</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">
              Higher-Timeframe (HTF) Bias Notes &amp; Key Levels
            </label>
            <textarea
              rows={4}
              value={htfBiasNotes}
              onChange={(e) => setHtfBiasNotes(e.target.value)}
              placeholder="Write your directional narrative, liquidity draws, and areas where you will stand aside..."
              className="w-full px-3 py-2.5 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-[#0EA5E9]"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">
                Max Daily Loss Limit ($)
              </label>
              <input
                type="number"
                min="0"
                step="10"
                value={maxDailyLossDollar}
                onChange={(e) => setMaxDailyLossDollar(e.target.value)}
                placeholder="e.g. 500 (enforced by grading engine)"
                className="w-full px-3 py-2 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs font-mono text-slate-100 placeholder-slate-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">
                Max Losses Allowed Today (#)
              </label>
              <input
                type="number"
                min="1"
                step="1"
                value={maxDailyLossesCount}
                onChange={(e) => setMaxDailyLossesCount(e.target.value)}
                placeholder="e.g. 2 (enforced by grading engine)"
                className="w-full px-3 py-2 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs font-mono text-slate-100 placeholder-slate-500"
              />
            </div>
          </div>

          {/* Mental Readiness Check */}
          <div className="pt-3 border-t border-[#1E293B] space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-200">
                Mental Readiness Check
              </label>
              <div className="flex items-center gap-1.5 font-mono text-xs">
                <span className="text-slate-400">Score:</span>
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setMentalReadinessScore(n)}
                    className={`w-7 h-7 rounded border font-semibold ${
                      mentalReadinessScore === n
                        ? 'border-[#0EA5E9] bg-[#0EA5E9]/20 text-[#38BDF8]'
                        : 'border-[#1E293B] bg-[#090D16] text-slate-400'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              {[
                { key: 'sleptWell', label: 'Rested & physically focused' },
                { key: 'noRevengeUrge', label: 'Zero FOMO or revenge urgency' },
                { key: 'rulesReviewed', label: 'Reviewed Playbook & Hard Rules' },
                { key: 'acceptedRisk', label: 'Fully accepted predefined stop-loss risk' },
              ].map((item) => {
                const k = item.key as keyof typeof mentalChecks;
                return (
                  <label
                    key={item.key}
                    className={`flex items-center gap-2.5 p-2.5 rounded-lg border cursor-pointer ${
                      mentalChecks[k]
                        ? 'border-emerald-500/40 bg-emerald-950/15 text-slate-100'
                        : 'border-[#1E293B] bg-[#090D16] text-slate-400'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={mentalChecks[k]}
                      onChange={(e) =>
                        setMentalChecks((prev) => ({ ...prev, [k]: e.target.checked }))
                      }
                      className="h-4 w-4 rounded accent-[#10B981]"
                    />
                    <span>{item.label}</span>
                  </label>
                );
              })}
            </div>

            <input
              type="text"
              value={readinessNote}
              onChange={(e) => setReadinessNote(e.target.value)}
              placeholder="Intention or psychological note for this session (optional)"
              className="w-full px-3 py-2 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs text-slate-100 placeholder-slate-500"
            />
          </div>

          <button
            type="submit"
            className="w-full py-2.5 rounded-lg bg-[#0EA5E9] hover:bg-[#38BDF8] text-[#090D16] text-xs font-semibold transition-colors"
          >
            {allMentalChecked
              ? 'Complete Ritual & Unlock Session'
              : 'Save Pre-Session Log'}
          </button>
        </form>

        {/* Session Log History */}
        <div className="lg:col-span-5 rounded-xl border border-[#1E293B] bg-[#111827] overflow-hidden">
          <div className="px-6 py-4 border-b border-[#1E293B] flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-100">
              Logged Session Check-Ins ({dailySessionLogs.length})
            </h3>
          </div>

          {dailySessionLogs.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-400">
              No daily session logs recorded yet. Complete the ritual on the left to log your first session plan.
            </div>
          ) : (
            <div className="divide-y divide-[#1E293B] max-h-[560px] overflow-y-auto">
              {dailySessionLogs.map((log) => (
                <div key={log.id} className="p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="text-xs font-mono font-semibold text-slate-100">
                      {log.date} · {log.session}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono text-[#38BDF8]">
                        Readiness {log.mentalReadinessScore}/5
                      </span>
                      <button
                        type="button"
                        onClick={() => deleteDailySessionLog(log.id)}
                        className="p-1 text-slate-500 hover:text-[#EF4444]"
                        title="Delete session log"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-slate-300 whitespace-pre-wrap">{log.htfBiasNotes}</p>
                  <div className="text-[11px] font-mono text-slate-500">
                    {log.maxDailyLossDollar !== null && `Max Loss: $${log.maxDailyLossDollar} · `}
                    {log.maxDailyLossesCount !== null && `Max Losses: ${log.maxDailyLossesCount}`}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
