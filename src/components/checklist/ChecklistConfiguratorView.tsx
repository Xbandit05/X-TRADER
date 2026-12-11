import React, { useEffect, useState } from 'react';
import {
  AlertOctagon,
  CheckSquare,
  Plus,
  ShieldAlert,
  Sliders,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { useTradingStore } from '../../context/TradingStoreContext.tsx';
import { GradeThresholds, NumericLimits } from '../../types/trading.ts';

export const ChecklistConfiguratorView: React.FC = () => {
  const {
    playbooks,
    gradingConfig,
    addChecklistRule,
    updateChecklistRule,
    deleteChecklistRule,
    addMistakeTag,
    removeMistakeTag,
    updateGradingConfig,
  } = useTradingStore();

  // New Rule Form
  const [label, setLabel] = useState('');
  const [category, setCategory] = useState('');
  const [playbookScope, setPlaybookScope] = useState('ALL');
  const [weight, setWeight] = useState('20');
  const [isHardRule, setIsHardRule] = useState(true);
  const [description, setDescription] = useState('');

  // Custom Mistake Tags Input
  const [newTagInput, setNewTagInput] = useState('');

  // Editable Limits & Thresholds
  const [limitsDraft, setLimitsDraft] = useState<NumericLimits>(gradingConfig.limits);
  const [thresholdsDraft, setThresholdsDraft] = useState<GradeThresholds>(
    gradingConfig.thresholds
  );
  const [savedBanner, setSavedBanner] = useState(false);

  useEffect(() => {
    setLimitsDraft(gradingConfig.limits);
    setThresholdsDraft(gradingConfig.thresholds);
  }, [gradingConfig.limits, gradingConfig.thresholds]);

  const handleAddRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!label.trim()) return;
    addChecklistRule({
      label: label.trim(),
      category: category.trim() || 'Execution',
      playbookId: playbookScope,
      weight: Math.max(0, Number(weight) || 0),
      isHardRule,
      description: description.trim() || undefined,
      enabled: true,
    });
    setLabel('');
    setCategory('');
    setWeight('20');
    setDescription('');
  };

  const handleAddTag = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTagInput.trim()) return;
    addMistakeTag(newTagInput);
    setNewTagInput('');
  };

  const handleLimitChange = (field: keyof NumericLimits, rawValue: string) => {
    const trimmed = rawValue.trim();
    const parsed = trimmed === '' ? null : Number(trimmed);
    setLimitsDraft((prev) => ({
      ...prev,
      [field]: parsed !== null && Number.isFinite(parsed) ? parsed : null,
    }));
  };

  const handleSaveLimitsAndThresholds = (e: React.FormEvent) => {
    e.preventDefault();
    updateGradingConfig({
      limits: limitsDraft,
      thresholds: thresholdsDraft,
    });
    setSavedBanner(true);
    setTimeout(() => setSavedBanner(false), 2500);
  };

  const getPlaybookLabel = (pbId: string) => {
    if (pbId === 'ALL' || !pbId) return 'All Playbooks (Global)';
    return playbooks.find((p) => p.id === pbId)?.name || 'Deleted Playbook';
  };

  const enabledRules = gradingConfig.rules.filter((r) => r.enabled);
  const totalWeight = enabledRules.reduce((acc, r) => acc + (Number(r.weight) || 0), 0);
  const hardRulesCount = enabledRules.filter((r) => r.isHardRule).length;

  return (
    <div className="space-y-6">
      {/* Deterministic Engine Explanation Header */}
      <div className="rounded-xl border border-[#1E293B] bg-[#111827] p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-100">
              Unforgiving Rule-Based Grading &amp; Mistake Tags Configurator
            </h2>
            <p className="text-sm text-slate-400 mt-1 max-w-3xl">
              Every trade you log is graded strictly against your checklist rules, numeric limits, and Realized R capture threshold. Failing any <strong className="text-[#EF4444]">Non-Negotiable Hard Rule</strong> or numeric cap locks the grade to <strong className="font-mono text-[#EF4444]">F - VIOLATION</strong> even on profitable trades.
            </p>
          </div>

          <div className="flex items-center gap-6 shrink-0 font-mono text-xs">
            <div>
              <div className="text-slate-500">Active Rules</div>
              <div className="text-lg font-bold text-slate-100 tabular-nums">
                {enabledRules.length}
              </div>
            </div>
            <div>
              <div className="text-slate-500">Hard Rules</div>
              <div className="text-lg font-bold text-[#EF4444] tabular-nums">
                {hardRulesCount}
              </div>
            </div>
            <div>
              <div className="text-slate-500">Total Weight</div>
              <div className="text-lg font-bold text-[#38BDF8] tabular-nums">
                {totalWeight} pts
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Checklist Rules Builder + Mistake Tags */}
        <div className="lg:col-span-7 space-y-6">
          {/* Add Checklist Rule Form */}
          <form
            onSubmit={handleAddRule}
            className="rounded-xl border border-[#1E293B] bg-[#111827] p-6 space-y-4"
          >
            <div className="flex items-center gap-2">
              <CheckSquare size={16} className="text-[#38BDF8]" />
              <h3 className="text-sm font-semibold text-slate-100">
                Add Pre-Trade Checklist Rule
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-400 mb-1">
                  Rule Statement
                </label>
                <input
                  type="text"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="Enter exact pre-trade condition required..."
                  className="w-full px-3 py-2 rounded-lg border border-[#1E293B] bg-[#090D16] text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-[#0EA5E9]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">
                  Playbook Scope
                </label>
                <select
                  value={playbookScope}
                  onChange={(e) => setPlaybookScope(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs text-slate-100 focus:outline-none focus:border-[#0EA5E9]"
                >
                  <option value="ALL">All Playbooks (Global)</option>
                  {playbooks.map((pb) => (
                    <option key={pb.id} value={pb.id}>
                      {pb.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">
                    Category
                  </label>
                  <input
                    type="text"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    placeholder="e.g. Structure"
                    className="w-full px-3 py-2 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-[#0EA5E9]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">
                    Weight (pts)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="1"
                    value={weight}
                    onChange={(e) => setWeight(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs font-mono text-slate-100 focus:outline-none focus:border-[#0EA5E9]"
                  />
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-400 mb-1">
                  Verification Detail (Optional)
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Clarification shown during trade logging..."
                  className="w-full px-3 py-2 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-[#0EA5E9]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
              <label className="flex items-center gap-2.5 cursor-pointer text-xs">
                <input
                  type="checkbox"
                  checked={isHardRule}
                  onChange={(e) => setIsHardRule(e.target.checked)}
                  className="h-4 w-4 rounded border-[#1E293B] bg-[#090D16] accent-[#EF4444]"
                />
                <span className="font-medium text-slate-200">
                  Non-Negotiable Hard Rule
                </span>
                <span className="text-slate-500">(Instant F - VIOLATION if unchecked)</span>
              </label>

              <button
                type="submit"
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0EA5E9] hover:bg-[#38BDF8] text-[#090D16] text-xs font-semibold"
              >
                <Plus size={14} />
                <span>Add Rule</span>
              </button>
            </div>
          </form>

          {/* Configured Checklist Rules Table */}
          <div className="rounded-xl border border-[#1E293B] bg-[#111827] overflow-hidden">
            <div className="px-6 py-4 border-b border-[#1E293B] flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-100">
                Configured Checklist Rules ({gradingConfig.rules.length})
              </h3>
              <span className="text-xs text-slate-500 font-mono">Zero pre-loaded rules</span>
            </div>

            {gradingConfig.rules.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-400">
                No checklist rules configured yet. Add global or playbook-specific rules above.
              </div>
            ) : (
              <div className="divide-y divide-[#1E293B]">
                {gradingConfig.rules.map((rule) => (
                  <div
                    key={rule.id}
                    className={`p-4 flex flex-wrap items-center justify-between gap-4 ${
                      !rule.enabled ? 'opacity-50' : ''
                    }`}
                  >
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-sm">
                        <span className="font-medium text-slate-100">{rule.label}</span>
                        <span className="text-slate-600" aria-hidden="true">·</span>
                        <span className="text-xs text-slate-400">{rule.category}</span>
                        <span className="text-slate-600" aria-hidden="true">·</span>
                        <span className="text-xs text-[#38BDF8]">
                          {getPlaybookLabel(rule.playbookId)}
                        </span>
                        <span className="text-slate-600" aria-hidden="true">·</span>
                        <span className="text-xs font-mono text-slate-300">{rule.weight} pts</span>
                        {rule.isHardRule && (
                          <>
                            <span className="text-slate-600" aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#EF4444]">
                              <ShieldAlert size={12} />
                              <span>HARD RULE</span>
                            </span>
                          </>
                        )}
                      </div>
                      {rule.description && (
                        <p className="text-xs text-slate-400">{rule.description}</p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          updateChecklistRule(rule.id, { isHardRule: !rule.isHardRule })
                        }
                        className={`px-2.5 py-1 rounded border text-xs font-medium ${
                          rule.isHardRule
                            ? 'border-red-500/40 text-[#EF4444] bg-red-500/10'
                            : 'border-[#1E293B] text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {rule.isHardRule ? 'Hard Rule' : 'Weighted'}
                      </button>

                      <button
                        type="button"
                        onClick={() => updateChecklistRule(rule.id, { enabled: !rule.enabled })}
                        className="px-2.5 py-1 rounded border border-[#1E293B] text-xs text-slate-300 hover:border-[#0EA5E9]/50"
                      >
                        {rule.enabled ? 'Active' : 'Disabled'}
                      </button>

                      <button
                        type="button"
                        onClick={() => deleteChecklistRule(rule.id)}
                        className="p-1.5 rounded text-slate-500 hover:text-[#EF4444]"
                        title="Delete rule"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* User-Customizable Mistake Tags */}
          <div className="rounded-xl border border-[#1E293B] bg-[#111827] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Tag size={16} className="text-amber-400" />
                <h3 className="text-sm font-semibold text-slate-100">
                  Custom Mistake Tags ({gradingConfig.mistakeTags.length})
                </h3>
              </div>
              <span className="text-xs text-slate-500 font-mono">100% User-Authored</span>
            </div>

            <p className="text-xs text-slate-400">
              Define your personal behavioral mistake tags. Tagging trades during logging feeds directly into Mistake Cost Attribution (`$`) so you can quantify exactly what each habit costs.
            </p>

            <form onSubmit={handleAddTag} className="flex gap-2">
              <input
                type="text"
                value={newTagInput}
                onChange={(e) => setNewTagInput(e.target.value)}
                placeholder="Create mistake tag (e.g. Chased Entry, Moved SL)..."
                className="flex-1 px-3 py-2 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-[#0EA5E9]"
              />
              <button
                type="submit"
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0EA5E9] hover:bg-[#38BDF8] text-[#090D16] text-xs font-semibold"
              >
                <Plus size={14} />
                <span>Add Tag</span>
              </button>
            </form>

            {gradingConfig.mistakeTags.length === 0 ? (
              <div className="p-4 rounded-lg border border-dashed border-[#1E293B] bg-[#090D16] text-xs text-slate-500 text-center">
                No mistake tags defined yet. Add tags above or inline while logging a trade.
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {gradingConfig.mistakeTags.map((tag) => (
                  <div
                    key={tag}
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs text-slate-200"
                  >
                    <span>{tag}</span>
                    <button
                      type="button"
                      onClick={() => removeMistakeTag(tag)}
                      className="text-slate-500 hover:text-[#EF4444]"
                      title="Remove tag"
                    >
                      <X size={12} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Hard Numeric Limits, Early-Exit Threshold & Grade Scale */}
        <div className="lg:col-span-5 space-y-6">
          <form
            onSubmit={handleSaveLimitsAndThresholds}
            className="rounded-xl border border-[#1E293B] bg-[#111827] p-6 space-y-6"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sliders size={16} className="text-[#38BDF8]" />
                <h3 className="text-sm font-semibold text-slate-100">
                  Hard Numeric Risk &amp; R-Capture Thresholds
                </h3>
              </div>
              {savedBanner && (
                <span className="text-xs font-medium text-[#10B981]">Saved</span>
              )}
            </div>

            <p className="text-xs text-slate-400">
              Leave any field blank to disable that check. Breaching risk/count thresholds locks the trade to <strong className="text-[#EF4444]">F - VIOLATION</strong>.
            </p>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Max Risk % Per Trade
                </label>
                <input
                  type="number"
                  step="0.05"
                  min="0"
                  value={limitsDraft.maxRiskPercentPerTrade ?? ''}
                  onChange={(e) => handleLimitChange('maxRiskPercentPerTrade', e.target.value)}
                  placeholder="Unset (e.g. 1.0)"
                  className="w-full px-3 py-2 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs font-mono text-slate-100 placeholder-slate-500 focus:outline-none focus:border-[#0EA5E9]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Minimum Planned R:R
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={limitsDraft.minPlannedRR ?? ''}
                  onChange={(e) => handleLimitChange('minPlannedRR', e.target.value)}
                  placeholder="Unset (e.g. 2.0)"
                  className="w-full px-3 py-2 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs font-mono text-slate-100 placeholder-slate-500 focus:outline-none focus:border-[#0EA5E9]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Max Trades / Day
                  </label>
                  <input
                    type="number"
                    step="1"
                    min="1"
                    value={limitsDraft.maxTradesPerDay ?? ''}
                    onChange={(e) => handleLimitChange('maxTradesPerDay', e.target.value)}
                    placeholder="Unset (e.g. 2)"
                    className="w-full px-3 py-2 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs font-mono text-slate-100 placeholder-slate-500 focus:outline-none focus:border-[#0EA5E9]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Max Losses / Day
                  </label>
                  <input
                    type="number"
                    step="1"
                    min="1"
                    value={limitsDraft.maxLossesPerDay ?? ''}
                    onChange={(e) => handleLimitChange('maxLossesPerDay', e.target.value)}
                    placeholder="Unset (e.g. 2)"
                    className="w-full px-3 py-2 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs font-mono text-slate-100 placeholder-slate-500 focus:outline-none focus:border-[#0EA5E9]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Max Daily Net Loss ($)
                </label>
                <input
                  type="number"
                  step="10"
                  min="0"
                  value={limitsDraft.maxDailyLossAmount ?? ''}
                  onChange={(e) => handleLimitChange('maxDailyLossAmount', e.target.value)}
                  placeholder="Unset (e.g. 1000)"
                  className="w-full px-3 py-2 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs font-mono text-slate-100 placeholder-slate-500 focus:outline-none focus:border-[#0EA5E9]"
                />
              </div>

              <div className="pt-3 border-t border-[#1E293B]">
                <label className="block text-xs font-medium text-amber-400 mb-1">
                  Min Realized R Capture % (Early-Exit Leak Threshold)
                </label>
                <input
                  type="number"
                  step="5"
                  min="1"
                  max="100"
                  value={limitsDraft.minRealizedRCapturePct ?? ''}
                  onChange={(e) => handleLimitChange('minRealizedRCapturePct', e.target.value)}
                  placeholder="Unset (e.g. 70)"
                  className="w-full px-3 py-2 rounded-lg border border-amber-500/30 bg-[#090D16] text-xs font-mono text-slate-100 placeholder-slate-500 focus:outline-none focus:border-amber-400"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  If a winning trade captures less than this % of Planned R:R, ICC BANDIT flags it as an <strong className="text-amber-400">Execution / Early-Exit Leak</strong>.
                </p>
              </div>
            </div>

            <div className="pt-4 border-t border-[#1E293B] space-y-3">
              <div className="flex items-center gap-2">
                <AlertOctagon size={15} className="text-[#38BDF8]" />
                <h4 className="text-xs font-semibold text-slate-200 uppercase tracking-wider">
                  Weighted Grade Cutoffs (%)
                </h4>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono">
                <div>
                  <label className="block text-[11px] text-[#10B981] mb-1">A+ Min %</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={thresholdsDraft.aPlusMinPct}
                    onChange={(e) =>
                      setThresholdsDraft((p) => ({ ...p, aPlusMinPct: Number(e.target.value) }))
                    }
                    className="w-full px-2.5 py-1.5 rounded border border-[#1E293B] bg-[#090D16] text-xs text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#38BDF8] mb-1">A Min %</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={thresholdsDraft.aMinPct}
                    onChange={(e) =>
                      setThresholdsDraft((p) => ({ ...p, aMinPct: Number(e.target.value) }))
                    }
                    className="w-full px-2.5 py-1.5 rounded border border-[#1E293B] bg-[#090D16] text-xs text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-300 mb-1">B Min %</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={thresholdsDraft.bMinPct}
                    onChange={(e) =>
                      setThresholdsDraft((p) => ({ ...p, bMinPct: Number(e.target.value) }))
                    }
                    className="w-full px-2.5 py-1.5 rounded border border-[#1E293B] bg-[#090D16] text-xs text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-amber-400 mb-1">C Min %</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={thresholdsDraft.cMinPct}
                    onChange={(e) =>
                      setThresholdsDraft((p) => ({ ...p, cMinPct: Number(e.target.value) }))
                    }
                    className="w-full px-2.5 py-1.5 rounded border border-[#1E293B] bg-[#090D16] text-xs text-slate-100"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-lg bg-[#0EA5E9] hover:bg-[#38BDF8] text-[#090D16] text-xs font-semibold transition-colors"
            >
              Save Numeric Thresholds &amp; Grade Scale
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
