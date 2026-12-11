import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileJson,
  Trash2,
  Upload,
} from 'lucide-react';
import { useTradingStore } from '../../context/TradingStoreContext.tsx';
import {
  exportFullBackupBundle,
  generateMlReadyExecutedTradesCsv,
} from '../../utils/storage.ts';

export const ReportsBackupView: React.FC = () => {
  const {
    trades,
    playbooks,
    dailySessionLogs,
    gradingConfig,
    propChallenges,
    restoreFromBackup,
    resetAllData,
  } = useTradingStore();

  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const executedCount = useMemo(
    () => trades.filter((t) => t.outcome !== 'MISSED').length,
    [trades]
  );
  const missedCount = trades.length - executedCount;

  const downloadBlob = (content: string, filename: string, mimeType: string) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleExportCsv = () => {
    const csv = generateMlReadyExecutedTradesCsv(trades);
    const stamp = new Date().toISOString().slice(0, 10);
    downloadBlob(csv, `icc_bandit_executed_trades_ml_${stamp}.csv`, 'text/csv;charset=utf-8;');
    setStatusMessage({
      type: 'success',
      text: `Exported ${executedCount} executed trade rows to ML-ready CSV (Missed setups excluded).`,
    });
  };

  const handleExportJson = async () => {
    try {
      const bundle = await exportFullBackupBundle();
      const stamp = new Date().toISOString().slice(0, 10);
      downloadBlob(
        JSON.stringify(bundle, null, 2),
        `icc_bandit_full_backup_${stamp}.json`,
        'application/json'
      );
      setStatusMessage({
        type: 'success',
        text: `Full offline JSON backup exported (${Object.keys(bundle.images).length} attached images included).`,
      });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Backup export failed.',
      });
    }
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      await restoreFromBackup(text);
      setStatusMessage({
        type: 'success',
        text: 'Workspace restored successfully from JSON backup.',
      });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Invalid backup file.',
      });
    } finally {
      e.target.value = '';
    }
  };

  const handleConfirmReset = async () => {
    await resetAllData();
    setConfirmReset(false);
    setStatusMessage({
      type: 'success',
      text: 'All local storage and IndexedDB images wiped back to blank slate.',
    });
  };

  return (
    <div className="space-y-6">
      {statusMessage && (
        <div
          className={`rounded-xl border px-5 py-3.5 text-xs font-medium flex items-center gap-2.5 ${
            statusMessage.type === 'success'
              ? 'border-emerald-500/40 bg-emerald-950/20 text-[#10B981]'
              : 'border-red-500/40 bg-red-950/20 text-[#EF4444]'
          }`}
        >
          {statusMessage.type === 'success' ? (
            <CheckCircle2 size={15} />
          ) : (
            <AlertTriangle size={15} />
          )}
          <span>{statusMessage.text}</span>
        </div>
      )}

      {/* Workspace Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 font-mono">
        <div className="rounded-xl border border-[#1E293B] bg-[#111827] p-4">
          <div className="text-xs text-slate-400 font-sans">ICC Playbooks</div>
          <div className="mt-1.5 text-xl font-bold text-slate-100 tabular-nums">
            {playbooks.length} models
          </div>
        </div>
        <div className="rounded-xl border border-[#1E293B] bg-[#111827] p-4">
          <div className="text-xs text-slate-400 font-sans">Rules &amp; Tags</div>
          <div className="mt-1.5 text-xl font-bold text-[#38BDF8] tabular-nums">
            {gradingConfig.rules.length} rules · {gradingConfig.mistakeTags.length} tags
          </div>
        </div>
        <div className="rounded-xl border border-[#1E293B] bg-[#111827] p-4">
          <div className="text-xs text-slate-400 font-sans">Trade Logs</div>
          <div className="mt-1.5 text-xl font-bold text-slate-100 tabular-nums">
            {executedCount} exec · {missedCount} missed
          </div>
        </div>
        <div className="rounded-xl border border-[#1E293B] bg-[#111827] p-4">
          <div className="text-xs text-slate-400 font-sans">Sessions &amp; Prop</div>
          <div className="mt-1.5 text-xl font-bold text-slate-100 tabular-nums">
            {dailySessionLogs.length} days · {propChallenges.length} accts
          </div>
        </div>
      </div>

      {/* Export & Backup Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* ML-Ready CSV Export */}
        <div className="rounded-xl border border-[#1E293B] bg-[#111827] p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <FileSpreadsheet size={18} className="text-[#10B981]" />
              <h2 className="text-base font-semibold text-slate-100">
                Export Executed Trades to ML-Ready CSV
              </h2>
            </div>
            <p className="text-xs leading-relaxed text-slate-400">
              Exports only executed trades (excluding Missed Setups) with numeric ML columns (`outcome_num`, `direction_num`, `is_rule_violation`, `planned_rr`, `realized_rr`, `r_capture_pct`, `is_early_exit_leak`, `mistake_tags`, `weighted_score_pct`, `hour`, `day_of_week`) ready for Pandas &amp; Google Colab.
            </p>
            <div className="p-3 rounded-lg border border-[#1E293B] bg-[#090D16] text-[11px] font-mono text-slate-400">
              trade_id, datetime, hour, day_of_week, market, session, playbook_name, direction_num, planned_rr, realized_rr, r_capture_pct, is_early_exit_leak, outcome_num, net_pnl, grade, is_rule_violation, mistake_tags
            </div>
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={executedCount === 0}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#10B981] hover:bg-emerald-400 text-[#090D16] text-xs font-semibold disabled:opacity-40 transition-colors"
          >
            <Download size={14} />
            <span>Export Executed Trades CSV ({executedCount})</span>
          </button>
        </div>

        {/* Full JSON Backup & Restore */}
        <div className="rounded-xl border border-[#1E293B] bg-[#111827] p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <FileJson size={18} className="text-[#38BDF8]" />
              <h2 className="text-base font-semibold text-slate-100">
                Full Offline JSON Backup &amp; Restore
              </h2>
            </div>
            <p className="text-xs leading-relaxed text-slate-400">
              Bundles 100% of your local workspace—Daily Session Locks, ICC Playbooks, Cheat Sheet cards, checklist rules, mistake tags, numeric thresholds, prop challenges, custom pairs, trades (executed &amp; missed), and all IndexedDB images—into one `.json` archive.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={handleExportJson}
              className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#0EA5E9] hover:bg-[#38BDF8] text-[#090D16] text-xs font-semibold transition-colors"
            >
              <Download size={14} />
              <span>Export Full JSON</span>
            </button>

            <label className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs font-semibold text-slate-200 hover:border-[#0EA5E9]/60 cursor-pointer transition-colors">
              <Upload size={14} />
              <span>Import JSON Backup</span>
              <input
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={handleImportJson}
              />
            </label>
          </div>
        </div>
      </div>

      {/* Wipe Workspace */}
      <div className="rounded-xl border border-red-500/30 bg-[#111827] p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-semibold text-[#EF4444]">Reset Local Workspace</h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Permanently erases all trades, playbooks, daily sessions, checklist rules, mistake tags, prop challenges, and stored screenshots back to an empty blank slate.
          </p>
        </div>

        {!confirmReset ? (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg border border-red-500/40 text-xs font-semibold text-[#EF4444] hover:bg-red-500/10"
          >
            <Trash2 size={14} />
            <span>Wipe All Local Data</span>
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="px-3 py-2 rounded-lg border border-[#1E293B] text-xs text-slate-300"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmReset}
              className="px-4 py-2 rounded-lg bg-[#EF4444] text-white text-xs font-semibold"
            >
              Confirm Permanent Wipe
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
