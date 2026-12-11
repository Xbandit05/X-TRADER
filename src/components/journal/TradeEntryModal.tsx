import React, { useState, useEffect, useMemo } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  EyeOff,
  ImagePlus,
  ListChecks,
  Plus,
  ShieldAlert,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import {
  ChecklistResponse,
  NavTab,
  TradeDirection,
  TradeOutcome,
  TradeRecord,
  TradingSession,
} from '../../types/trading.ts';
import { useTradingStore } from '../../context/TradingStoreContext.tsx';
import {
  evaluateTradeStrictly,
  getApplicableChecklistRules,
} from '../../utils/gradingEngine.ts';
import { readFileAsDataUrl, saveStoredImage } from '../../utils/imageDb.ts';
import { StoredImage } from '../common/StoredImage.tsx';

interface TradeEntryModalProps {
  isOpen: boolean;
  onClose: () => void;
  editTrade?: TradeRecord | null;
  defaultOutcome?: TradeOutcome;
  defaultPlaybookId?: string;
  onNavigate: (tab: NavTab) => void;
}

const SESSIONS: TradingSession[] = [
  'Asian',
  'London',
  'New York AM',
  'New York PM',
  'Custom',
];

export const TradeEntryModal: React.FC<TradeEntryModalProps> = ({
  isOpen,
  onClose,
  editTrade,
  defaultOutcome,
  defaultPlaybookId,
  onNavigate,
}) => {
  const {
    allMarkets,
    addCustomMarket,
    playbooks,
    gradingConfig,
    dailySessionLogs,
    addMistakeTag,
    propChallenges,
    trades,
    hasRulesConfigured,
    saveTrade,
  } = useTradingStore();

  const [dateTime, setDateTime] = useState('');
  const [market, setMarket] = useState('US100');
  const [newCustomPair, setNewCustomPair] = useState('');
  const [showCustomPairInput, setShowCustomPairInput] = useState(false);

  const [session, setSession] = useState<TradingSession>('New York AM');
  const [direction, setDirection] = useState<TradeDirection>('BUY');
  const [playbookId, setPlaybookId] = useState('');

  const [entryPrice, setEntryPrice] = useState('');
  const [stopLoss, setStopLoss] = useState('');
  const [takeProfit, setTakeProfit] = useState('');
  const [plannedRR, setPlannedRR] = useState('2.0');
  const [realizedRR, setRealizedRR] = useState('2.0');
  const [riskPercent, setRiskPercent] = useState('1.0');

  const [accountSelection, setAccountSelection] = useState('personal');
  const [customAccountName, setCustomAccountName] = useState('Personal Account');

  const [outcome, setOutcome] = useState<TradeOutcome>('WIN');
  const [netPnl, setNetPnl] = useState('');
  const [mistakeTags, setMistakeTags] = useState<string[]>([]);
  const [inlineTagInput, setInlineTagInput] = useState('');

  const [beforeScreenshotId, setBeforeScreenshotId] = useState<string | undefined>(undefined);
  const [afterScreenshotId, setAfterScreenshotId] = useState<string | undefined>(undefined);
  const [executionNotes, setExecutionNotes] = useState('');

  const [checklistState, setChecklistState] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!isOpen) return;

    if (editTrade) {
      setDateTime(editTrade.dateTime);
      setMarket(editTrade.market);
      setSession(editTrade.session);
      setDirection(editTrade.direction);
      setPlaybookId(editTrade.playbookId || '');
      setEntryPrice(String(editTrade.entryPrice));
      setStopLoss(String(editTrade.stopLoss));
      setTakeProfit(String(editTrade.takeProfit));
      setPlannedRR(String(editTrade.plannedRR));
      setRealizedRR(String(editTrade.realizedRR ?? editTrade.plannedRR));
      setRiskPercent(String(editTrade.riskPercent));
      setOutcome(editTrade.outcome);
      setNetPnl(String(editTrade.netPnl));
      setMistakeTags(editTrade.mistakeTags || []);
      setBeforeScreenshotId(editTrade.beforeScreenshotId);
      setAfterScreenshotId(editTrade.afterScreenshotId);
      setExecutionNotes(editTrade.executionNotes);

      const isChallenge = propChallenges.some((c) => c.id === editTrade.accountId);
      setAccountSelection(isChallenge ? editTrade.accountId : 'personal');
      setCustomAccountName(editTrade.accountName);

      const map: Record<string, boolean> = {};
      gradingConfig.rules
        .filter((r) => r.enabled)
        .forEach((r) => {
          const prev = editTrade.checklistResponses.find((cr) => cr.ruleId === r.id);
          map[r.id] = prev ? prev.passed : false;
        });
      setChecklistState(map);
    } else {
      const nowLocal = new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16);
      const initPbId = defaultPlaybookId || playbooks[0]?.id || '';
      const initPlanned =
        gradingConfig.limits.minPlannedRR !== null
          ? String(gradingConfig.limits.minPlannedRR)
          : '2.0';
      const initOutcome = defaultOutcome || 'WIN';

      setDateTime(nowLocal);
      setMarket(allMarkets[0] || 'US100');
      setSession('New York AM');
      setDirection('BUY');
      setPlaybookId(initPbId);
      setEntryPrice('');
      setStopLoss('');
      setTakeProfit('');
      setPlannedRR(initPlanned);
      setRealizedRR(initOutcome === 'MISSED' ? '0' : initPlanned);
      setRiskPercent(
        gradingConfig.limits.maxRiskPercentPerTrade !== null
          ? String(gradingConfig.limits.maxRiskPercentPerTrade)
          : '1.0'
      );
      setAccountSelection(propChallenges[0]?.id || 'personal');
      setCustomAccountName(propChallenges[0]?.name || 'Personal Account');
      setOutcome(initOutcome);
      setNetPnl(initOutcome === 'MISSED' ? '0' : '');
      setMistakeTags([]);
      setInlineTagInput('');
      setBeforeScreenshotId(undefined);
      setAfterScreenshotId(undefined);
      setExecutionNotes('');

      const initMap: Record<string, boolean> = {};
      gradingConfig.rules
        .filter((r) => r.enabled)
        .forEach((r) => {
          initMap[r.id] = false;
        });
      setChecklistState(initMap);
    }
  }, [
    isOpen,
    editTrade,
    defaultOutcome,
    defaultPlaybookId,
    playbooks,
    gradingConfig.rules,
    gradingConfig.limits,
    propChallenges,
    allMarkets,
  ]);

  const handleAutoCalcRR = () => {
    const e = Number(entryPrice);
    const sl = Number(stopLoss);
    const tp = Number(takeProfit);
    if (!Number.isFinite(e) || !Number.isFinite(sl) || !Number.isFinite(tp)) return;
    const risk = Math.abs(e - sl);
    const reward = Math.abs(tp - e);
    if (risk > 0) {
      const rrStr = (reward / risk).toFixed(2);
      setPlannedRR(rrStr);
      if (!editTrade && outcome === 'WIN') {
        setRealizedRR(rrStr);
      }
    }
  };

  const applicableRules = useMemo(
    () => getApplicableChecklistRules(gradingConfig, playbookId),
    [gradingConfig, playbookId]
  );

  const checklistResponses: ChecklistResponse[] = useMemo(() => {
    return applicableRules.map((r) => ({
      ruleId: r.id,
      label: r.label,
      category: r.category,
      isHardRule: r.isHardRule,
      weight: r.weight,
      passed: checklistState[r.id] === true,
    }));
  }, [applicableRules, checklistState]);

  const daySessionLog = useMemo(() => {
    const tradeDate = dateTime.slice(0, 10);
    return dailySessionLogs.find((l) => l.date === tradeDate);
  }, [dailySessionLogs, dateTime]);

  const liveAuditPreview = useMemo(() => {
    return evaluateTradeStrictly(
      {
        tradeId: editTrade?.id,
        dateTime,
        riskPercent: Number(riskPercent) || 0,
        plannedRR: Number(plannedRR) || 0,
        realizedRR: Number(realizedRR) || 0,
        playbookId,
        outcome,
        netPnl: outcome === 'MISSED' ? 0 : Number(netPnl) || 0,
        checklistResponses,
      },
      trades,
      gradingConfig,
      daySessionLog
    );
  }, [
    editTrade?.id,
    dateTime,
    riskPercent,
    plannedRR,
    realizedRR,
    playbookId,
    outcome,
    netPnl,
    checklistResponses,
    trades,
    gradingConfig,
    daySessionLog,
  ]);

  if (!isOpen) return null;

  const handleUploadImage = async (
    target: 'before' | 'after',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const id = `tr_${target}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      await saveStoredImage(id, dataUrl);
      if (target === 'before') {
        setBeforeScreenshotId(id);
      } else {
        setAfterScreenshotId(id);
      }
    } catch (err) {
      console.error('Failed to store chart screenshot:', err);
    } finally {
      e.target.value = '';
    }
  };

  const handleAddPair = () => {
    if (!newCustomPair.trim()) return;
    const clean = newCustomPair.trim().toUpperCase().replace(/[^A-Z0-9._-]/g, '');
    if (clean) {
      addCustomMarket(clean);
      setMarket(clean);
    }
    setNewCustomPair('');
    setShowCustomPairInput(false);
  };

  const handleToggleTag = (tag: string) => {
    setMistakeTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleAddInlineTag = () => {
    const clean = inlineTagInput.trim();
    if (!clean) return;
    addMistakeTag(clean);
    if (!mistakeTags.includes(clean)) {
      setMistakeTags((prev) => [...prev, clean]);
    }
    setInlineTagInput('');
  };

  const handleSelectOutcome = (next: TradeOutcome) => {
    setOutcome(next);
    if (next === 'MISSED') {
      setNetPnl('0');
      setRealizedRR('0');
    } else if (next === 'LOSS') {
      setRealizedRR('-1.0');
    } else if (next === 'BE') {
      setRealizedRR('0');
      if (!netPnl) setNetPnl('0');
    } else if (next === 'WIN') {
      setRealizedRR(plannedRR || '2.0');
    }
  };

  const isGateBlocked = !hasRulesConfigured && outcome !== 'MISSED';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isGateBlocked) return;

    const selectedChallenge = propChallenges.find((c) => c.id === accountSelection);
    const resolvedAccountId = selectedChallenge ? selectedChallenge.id : 'personal';
    const resolvedAccountName = selectedChallenge
      ? selectedChallenge.name
      : customAccountName.trim() || 'Personal Account';

    const selectedPlaybook = playbooks.find((p) => p.id === playbookId);

    saveTrade(
      {
        dateTime,
        market,
        session,
        direction,
        entryPrice: Number(entryPrice) || 0,
        stopLoss: Number(stopLoss) || 0,
        takeProfit: Number(takeProfit) || 0,
        plannedRR: Number(plannedRR) || 0,
        realizedRR: Number(realizedRR) || 0,
        riskPercent: Number(riskPercent) || 0,
        accountId: resolvedAccountId,
        accountName: resolvedAccountName,
        playbookId: selectedPlaybook?.id || '',
        playbookName: selectedPlaybook?.name || 'Unassigned',
        mistakeTags,
        checklistResponses,
        outcome,
        netPnl: outcome === 'MISSED' ? 0 : Number(netPnl) || 0,
        beforeScreenshotId,
        afterScreenshotId,
        executionNotes: executionNotes.trim(),
      },
      editTrade?.id
    );
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 overflow-y-auto">
      <div className="w-full max-w-4xl rounded-xl border border-[#1E293B] bg-[#111827] shadow-2xl my-6 overflow-hidden">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-[#1E293B] flex items-center justify-between bg-[#090D16]">
          <div>
            <h2 className="text-base font-semibold text-slate-100">
              {editTrade
                ? 'Edit Logged Execution'
                : outcome === 'MISSED'
                ? 'Log Missed Playbook Setup'
                : 'Dynamic Pre-Trade Gate & Trade Logger'}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Graded strictly against your configured checklist rules, daily limits, and Realized R capture threshold
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-[#111827]"
          >
            <X size={18} />
          </button>
        </div>

        {/* Gate Blocker if user has NOT configured any rules yet */}
        {isGateBlocked ? (
          <div className="p-10 text-center space-y-4">
            <ShieldAlert size={36} className="mx-auto text-[#EF4444]" />
            <h3 className="text-lg font-semibold text-slate-100">
              No Grading Rules or Risk Limits Configured
            </h3>
            <p className="text-sm text-slate-400 max-w-lg mx-auto">
              ICC BANDIT enforces strict rule-based grading without pre-baked templates. Define at least one checklist rule or numeric risk limit in Strict Rules &amp; Tags before logging executed trades.
            </p>
            <div className="pt-2 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg border border-[#1E293B] text-xs font-medium text-slate-300 hover:bg-[#090D16]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNavigate('checklist');
                }}
                className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0EA5E9] hover:bg-[#38BDF8] text-[#090D16] text-xs font-semibold"
              >
                <ListChecks size={15} />
                <span>Configure Checklist &amp; Rules First</span>
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-6 max-h-[82vh] overflow-y-auto">
            {/* Live Strict Audit Banner */}
            <div
              className={`rounded-lg border p-4 ${
                outcome === 'MISSED'
                  ? 'border-[#0EA5E9]/40 bg-[#0EA5E9]/10'
                  : liveAuditPreview.isRuleViolation
                  ? 'border-red-500/50 bg-red-950/20'
                  : liveAuditPreview.hasEarlyExitLeak
                  ? 'border-amber-500/50 bg-amber-950/20'
                  : 'border-emerald-500/40 bg-emerald-950/15'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  {outcome === 'MISSED' ? (
                    <EyeOff size={18} className="text-[#38BDF8] shrink-0" />
                  ) : liveAuditPreview.isRuleViolation ? (
                    <AlertTriangle size={18} className="text-[#EF4444] shrink-0" />
                  ) : liveAuditPreview.hasEarlyExitLeak ? (
                    <AlertTriangle size={18} className="text-amber-400 shrink-0" />
                  ) : (
                    <CheckCircle2 size={18} className="text-[#10B981] shrink-0" />
                  )}
                  <div>
                    <div className="text-xs font-medium text-slate-200">
                      {outcome === 'MISSED'
                        ? 'Missed Setup Mode (Isolated from Real P&L & Win Rate)'
                        : 'Live Deterministic Grade & R-Leak Audit'}
                    </div>
                    <div className="text-xs text-slate-400 font-mono">
                      Weighted Checklist: {liveAuditPreview.weightedScorePct.toFixed(1)}% ·{' '}
                      {liveAuditPreview.passedRulesCount}/{liveAuditPreview.totalRulesCount} Rules Passed
                      {liveAuditPreview.rCapturePct !== null &&
                        ` · R-Capture: ${liveAuditPreview.rCapturePct.toFixed(1)}%`}
                    </div>
                  </div>
                </div>

                <div
                  className={`px-3 py-1.5 rounded-lg font-mono text-sm font-bold border ${
                    outcome === 'MISSED'
                      ? 'border-[#0EA5E9]/50 bg-[#0EA5E9]/15 text-[#38BDF8]'
                      : liveAuditPreview.isRuleViolation
                      ? 'border-red-500/50 bg-red-500/15 text-[#EF4444]'
                      : 'border-emerald-500/40 bg-emerald-500/15 text-[#10B981]'
                  }`}
                >
                  GRADE: {liveAuditPreview.grade}
                </div>
              </div>

              {(liveAuditPreview.hardRuleFailures.length > 0 ||
                liveAuditPreview.numericLimitBreaches.length > 0 ||
                liveAuditPreview.hasEarlyExitLeak) && (
                <div className="mt-3 pt-3 border-t border-[#1E293B] space-y-1">
                  {liveAuditPreview.hardRuleFailures.map((msg, i) => (
                    <div key={`hf-${i}`} className="text-xs font-medium text-[#EF4444]">
                      • Hard Rule Violation: {msg}
                    </div>
                  ))}
                  {liveAuditPreview.numericLimitBreaches.map((msg, i) => (
                    <div key={`nb-${i}`} className="text-xs font-medium text-[#EF4444]">
                      • Numeric Limit Breached: {msg}
                    </div>
                  ))}
                  {liveAuditPreview.hasEarlyExitLeak && liveAuditPreview.earlyExitLeakReason && (
                    <div className="text-xs font-medium text-amber-400">
                      • {liveAuditPreview.earlyExitLeakReason}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Primary Trade Parameters */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">
                  Date &amp; Time
                </label>
                <input
                  type="datetime-local"
                  value={dateTime}
                  onChange={(e) => setDateTime(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs font-mono text-slate-100 focus:outline-none focus:border-[#0EA5E9]"
                  required
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-medium text-slate-400">Market</label>
                  <button
                    type="button"
                    onClick={() => setShowCustomPairInput((s) => !s)}
                    className="text-[11px] text-[#38BDF8] hover:underline"
                  >
                    + Add Pair
                  </button>
                </div>
                {showCustomPairInput ? (
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={newCustomPair}
                      onChange={(e) => setNewCustomPair(e.target.value)}
                      placeholder="EURUSD"
                      className="flex-1 px-2.5 py-2 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs font-mono uppercase text-slate-100"
                    />
                    <button
                      type="button"
                      onClick={handleAddPair}
                      className="px-2.5 py-2 rounded-lg bg-[#0EA5E9] text-[#090D16] text-xs font-semibold"
                    >
                      Add
                    </button>
                  </div>
                ) : (
                  <select
                    value={market}
                    onChange={(e) => setMarket(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs font-mono font-semibold text-slate-100 focus:outline-none focus:border-[#0EA5E9]"
                  >
                    {allMarkets.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">
                  Session
                </label>
                <select
                  value={session}
                  onChange={(e) => setSession(e.target.value as TradingSession)}
                  className="w-full px-3 py-2 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs text-slate-100 focus:outline-none focus:border-[#0EA5E9]"
                >
                  {SESSIONS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">
                  ICC Playbook
                </label>
                <select
                  value={playbookId}
                  onChange={(e) => setPlaybookId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs text-slate-100 focus:outline-none focus:border-[#0EA5E9]"
                >
                  <option value="">Unassigned / General</option>
                  {playbooks.map((pb) => (
                    <option key={pb.id} value={pb.id}>
                      {pb.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">
                  Direction
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setDirection('BUY')}
                    className={`py-2 rounded-lg border text-xs font-semibold transition-colors ${
                      direction === 'BUY'
                        ? 'border-emerald-500/60 bg-emerald-500/15 text-[#10B981]'
                        : 'border-[#1E293B] bg-[#090D16] text-slate-400'
                    }`}
                  >
                    BUY
                  </button>
                  <button
                    type="button"
                    onClick={() => setDirection('SELL')}
                    className={`py-2 rounded-lg border text-xs font-semibold transition-colors ${
                      direction === 'SELL'
                        ? 'border-red-500/60 bg-red-500/15 text-[#EF4444]'
                        : 'border-[#1E293B] bg-[#090D16] text-slate-400'
                    }`}
                  >
                    SELL
                  </button>
                </div>
              </div>
            </div>

            {/* Pricing & R-Multiple Numbers */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">
                  Entry Price
                </label>
                <input
                  type="number"
                  step="any"
                  value={entryPrice}
                  onChange={(e) => setEntryPrice(e.target.value)}
                  onBlur={handleAutoCalcRR}
                  placeholder="0.00"
                  className="w-full px-3 py-2 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs font-mono text-slate-100"
                  required={outcome !== 'MISSED'}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">
                  Stop Loss
                </label>
                <input
                  type="number"
                  step="any"
                  value={stopLoss}
                  onChange={(e) => setStopLoss(e.target.value)}
                  onBlur={handleAutoCalcRR}
                  placeholder="0.00"
                  className="w-full px-3 py-2 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs font-mono text-slate-100"
                  required={outcome !== 'MISSED'}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">
                  Take Profit
                </label>
                <input
                  type="number"
                  step="any"
                  value={takeProfit}
                  onChange={(e) => setTakeProfit(e.target.value)}
                  onBlur={handleAutoCalcRR}
                  placeholder="0.00"
                  className="w-full px-3 py-2 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs font-mono text-slate-100"
                  required={outcome !== 'MISSED'}
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-medium text-slate-400">Planned R:R</label>
                  {gradingConfig.limits.minPlannedRR !== null && (
                    <span className="text-[10px] font-mono text-slate-500">
                      Min {gradingConfig.limits.minPlannedRR}
                    </span>
                  )}
                </div>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={plannedRR}
                  onChange={(e) => setPlannedRR(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs font-mono text-slate-100"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">
                  Realized R:R
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={outcome === 'MISSED' ? '0' : realizedRR}
                  onChange={(e) => setRealizedRR(e.target.value)}
                  disabled={outcome === 'MISSED'}
                  className="w-full px-3 py-2 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs font-mono text-slate-100 disabled:opacity-50"
                  required
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-medium text-slate-400">Risk %</label>
                  {gradingConfig.limits.maxRiskPercentPerTrade !== null && (
                    <span className="text-[10px] font-mono text-slate-500">
                      Max {gradingConfig.limits.maxRiskPercentPerTrade}%
                    </span>
                  )}
                </div>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={riskPercent}
                  onChange={(e) => setRiskPercent(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs font-mono text-slate-100"
                  required
                />
              </div>
            </div>

            {/* Account & Outcome Row */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">
                  Account / Prop Challenge
                </label>
                <select
                  value={accountSelection}
                  onChange={(e) => {
                    const val = e.target.value;
                    setAccountSelection(val);
                    const ch = propChallenges.find((c) => c.id === val);
                    if (ch) setCustomAccountName(ch.name);
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs text-slate-100"
                >
                  {propChallenges.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.firmName})
                    </option>
                  ))}
                  <option value="personal">Personal / Custom Account</option>
                </select>
                {accountSelection === 'personal' && (
                  <input
                    type="text"
                    value={customAccountName}
                    onChange={(e) => setCustomAccountName(e.target.value)}
                    placeholder="Account name"
                    className="mt-2 w-full px-3 py-1.5 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs text-slate-100"
                  />
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">
                  Outcome
                </label>
                <div className="grid grid-cols-4 gap-1.5">
                  {(['WIN', 'LOSS', 'BE', 'MISSED'] as TradeOutcome[]).map((o) => (
                    <button
                      key={o}
                      type="button"
                      onClick={() => handleSelectOutcome(o)}
                      className={`py-2 rounded-lg border text-[11px] font-semibold ${
                        outcome === o
                          ? o === 'WIN'
                            ? 'border-emerald-500/60 bg-emerald-500/15 text-[#10B981]'
                            : o === 'LOSS'
                            ? 'border-red-500/60 bg-red-500/15 text-[#EF4444]'
                            : o === 'BE'
                            ? 'border-[#0EA5E9]/60 bg-[#0EA5E9]/15 text-[#38BDF8]'
                            : 'border-amber-500/60 bg-amber-500/15 text-amber-300'
                          : 'border-[#1E293B] bg-[#090D16] text-slate-400'
                      }`}
                    >
                      {o}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">
                  Net PnL ($) {outcome === 'MISSED' && '(Forced $0)'}
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={outcome === 'MISSED' ? '0' : netPnl}
                  onChange={(e) => setNetPnl(e.target.value)}
                  disabled={outcome === 'MISSED'}
                  placeholder="-250.00 or 750.00"
                  className="w-full px-3 py-2 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs font-mono text-slate-100 disabled:opacity-50"
                  required={outcome !== 'MISSED'}
                />
              </div>
            </div>

            {/* Dynamic User-Configured Pre-Trade Checklist Gate */}
            <div className="pt-4 border-t border-[#1E293B] space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-slate-100">
                    Applicable Pre-Trade Checklist ({applicableRules.length})
                  </h3>
                  <p className="text-xs text-slate-400">
                    Global rules plus rules scoped to your selected playbook
                  </p>
                </div>
              </div>

              {applicableRules.length === 0 ? (
                <div className="p-4 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs text-slate-400">
                  No checklist toggle rules scoped to this playbook (numeric limits remain active).
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {applicableRules.map((rule) => {
                    const checked = checklistState[rule.id] === true;
                    const failedHard = rule.isHardRule && !checked && outcome !== 'MISSED';
                    return (
                      <label
                        key={rule.id}
                        className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                          checked
                            ? 'border-emerald-500/40 bg-emerald-950/15'
                            : failedHard
                            ? 'border-red-500/40 bg-red-950/15'
                            : 'border-[#1E293B] bg-[#090D16]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            setChecklistState((prev) => ({
                              ...prev,
                              [rule.id]: e.target.checked,
                            }))
                          }
                          className="mt-0.5 h-4 w-4 rounded border-[#1E293B] bg-[#111827] accent-[#0EA5E9]"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5 text-xs">
                            <span className="font-medium text-slate-100">{rule.label}</span>
                            {rule.isHardRule && (
                              <span className="font-mono text-[10px] font-semibold text-[#EF4444]">
                                · HARD RULE
                              </span>
                            )}
                            <span className="font-mono text-[10px] text-[#38BDF8]">
                              · {rule.weight} pts
                            </span>
                          </div>
                          {rule.description && (
                            <p className="text-[11px] text-slate-400 mt-0.5">{rule.description}</p>
                          )}
                        </div>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Mistake Tags Selector + Inline Tag Creation */}
            <div className="pt-4 border-t border-[#1E293B] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Tag size={14} className="text-amber-400" />
                  <h3 className="text-sm font-semibold text-slate-100">
                    Behavioral Mistake Tags
                  </h3>
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={inlineTagInput}
                    onChange={(e) => setInlineTagInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddInlineTag();
                      }
                    }}
                    placeholder="New mistake tag..."
                    className="px-2.5 py-1 rounded border border-[#1E293B] bg-[#090D16] text-xs text-slate-100 placeholder-slate-500"
                  />
                  <button
                    type="button"
                    onClick={handleAddInlineTag}
                    className="px-2.5 py-1 rounded bg-[#0EA5E9] text-[#090D16] text-xs font-semibold"
                  >
                    + Tag
                  </button>
                </div>
              </div>

              {gradingConfig.mistakeTags.length === 0 ? (
                <div className="text-xs text-slate-500">
                  No mistake tags configured yet. Type a new tag above to attach one.
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {gradingConfig.mistakeTags.map((tag) => {
                    const active = mistakeTags.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => handleToggleTag(tag)}
                        className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                          active
                            ? 'border-amber-500/60 bg-amber-500/15 text-amber-300'
                            : 'border-[#1E293B] bg-[#090D16] text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Before & After Chart Screenshots + Execution Notes */}
            <div className="pt-4 border-t border-[#1E293B] space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Before Chart */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-medium text-slate-400">
                      Before Entry Chart (IndexedDB)
                    </label>
                    {beforeScreenshotId && (
                      <button
                        type="button"
                        onClick={() => setBeforeScreenshotId(undefined)}
                        className="text-xs text-[#EF4444] hover:underline flex items-center gap-1"
                      >
                        <Trash2 size={11} />
                        <span>Remove</span>
                      </button>
                    )}
                  </div>
                  {beforeScreenshotId ? (
                    <StoredImage
                      imageId={beforeScreenshotId}
                      alt="Before chart screenshot"
                      className="w-full h-36 object-cover rounded-lg"
                    />
                  ) : (
                    <label className="h-36 rounded-lg border border-dashed border-[#1E293B] bg-[#090D16] flex flex-col items-center justify-center text-slate-400 hover:border-[#0EA5E9]/60 hover:text-[#38BDF8] cursor-pointer transition-colors">
                      <ImagePlus size={20} className="mb-1.5" />
                      <span className="text-xs">Upload Before Chart</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleUploadImage('before', e)}
                      />
                    </label>
                  )}
                </div>

                {/* After Chart */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-medium text-slate-400">
                      After Outcome Chart (IndexedDB)
                    </label>
                    {afterScreenshotId && (
                      <button
                        type="button"
                        onClick={() => setAfterScreenshotId(undefined)}
                        className="text-xs text-[#EF4444] hover:underline flex items-center gap-1"
                      >
                        <Trash2 size={11} />
                        <span>Remove</span>
                      </button>
                    )}
                  </div>
                  {afterScreenshotId ? (
                    <StoredImage
                      imageId={afterScreenshotId}
                      alt="After chart screenshot"
                      className="w-full h-36 object-cover rounded-lg"
                    />
                  ) : (
                    <label className="h-36 rounded-lg border border-dashed border-[#1E293B] bg-[#090D16] flex flex-col items-center justify-center text-slate-400 hover:border-[#0EA5E9]/60 hover:text-[#38BDF8] cursor-pointer transition-colors">
                      <ImagePlus size={20} className="mb-1.5" />
                      <span className="text-xs">Upload After Outcome Chart</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleUploadImage('after', e)}
                      />
                    </label>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">
                  Execution Notes &amp; Post-Trade Review
                </label>
                <textarea
                  rows={4}
                  value={executionNotes}
                  onChange={(e) => setExecutionNotes(e.target.value)}
                  placeholder="Document entry trigger, liquidity sweep, early-exit reasoning, or execution notes..."
                  className="w-full px-3 py-2.5 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-[#0EA5E9]"
                />
              </div>
            </div>

            {/* Footer Submit */}
            <div className="pt-4 border-t border-[#1E293B] flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg border border-[#1E293B] text-xs font-medium text-slate-300 hover:bg-[#090D16]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex items-center gap-1.5 px-5 py-2 rounded-lg bg-[#0EA5E9] hover:bg-[#38BDF8] text-[#090D16] text-xs font-semibold"
              >
                <Plus size={14} />
                <span>
                  {editTrade
                    ? 'Save Changes & Re-Grade'
                    : outcome === 'MISSED'
                    ? 'Save Missed Setup'
                    : 'Lock Trade & Audit Grade'}
                </span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
