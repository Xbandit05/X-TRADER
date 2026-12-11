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
  const { trades, playbooks, restoreFromBackup, resetAllData } = useTradingStore();

  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const executedCount = useMemo(
    () => trades.filter((t) => t.outcome !== 'MISSED').length,
    [trades]
  );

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
    downloadBlob(csv, `icc_bandit_trades_${stamp}.csv`, 'text/csv;charset=utf-8;');
    setStatusMessage({
      type: 'success',
      text: `Exported ${executedCount} trades to CSV.`,
    });
  };

  const handleExportJson = async () => {
    try {
      const bundle = await exportFullBackupBundle();
      const stamp = new Date().toISOString().slice(0, 10);
      downloadBlob(
        JSON.stringify(bundle, null, 2),
        `icc_bandit_backup_${stamp}.json`,
        'application/json'
      );
      setStatusMessage({
        type: 'success',
        text: `Full backup exported (${Object.keys(bundle.images).length} attached screenshots included).`,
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
        text: 'Journal restored successfully from backup.',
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
      text: 'All local trades, playbooks, and screenshots cleared.',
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

      {/* Simple Workspace Summary */}
      <div className="grid grid-cols-2 gap-4 font-mono">
        <div className="rounded-xl border border-[#1E293B] bg-[#111827] p-5">
          <div className="text-xs text-slate-400 font-sans">Logged Trades</div>
          <div className="mt-1.5 text-2xl font-bold text-slate-100 tabular-nums">
            {executedCount}
          </div>
        </div>
        <div className="rounded-xl border border-[#1E293B] bg-[#111827] p-5">
          <div className="text-xs text-slate-400 font-sans">Playbooks</div>
          <div className="mt-1.5 text-2xl font-bold text-[#38BDF8] tabular-nums">
            {playbooks.length}
          </div>
        </div>
      </div>

      {/* Export & Backup */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-[#1E293B] bg-[#111827] p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <FileSpreadsheet size={18} className="text-[#10B981]" />
              <h2 className="text-base font-semibold text-slate-100">
                Export Trades to CSV (Excel / Google Colab)
              </h2>
            </div>
            <p className="text-xs leading-relaxed text-slate-400">
              Download your trade history as a clean CSV spreadsheet ready for Excel, Pandas, or Google Colab analysis.
            </p>
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={executedCount === 0}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#10B981] hover:bg-emerald-400 text-[#090D16] text-xs font-semibold disabled:opacity-40 transition-colors"
          >
            <Download size={14} />
            <span>Export Trades CSV ({executedCount})</span>
          </button>
        </div>

        <div className="rounded-xl border border-[#1E293B] bg-[#111827] p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <FileJson size={18} className="text-[#38BDF8]" />
              <h2 className="text-base font-semibold text-slate-100">
                Offline JSON Backup &amp; Restore
              </h2>
            </div>
            <p className="text-xs leading-relaxed text-slate-400">
              Save or restore your entire journal—trades, playbooks, custom pairs, and chart screenshots—into one local `.json` file.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={handleExportJson}
              className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#0EA5E9] hover:bg-[#38BDF8] text-[#090D16] text-xs font-semibold transition-colors"
            >
              <Download size={14} />
              <span>Export Backup</span>
            </button>

            <label className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs font-semibold text-slate-200 hover:border-[#0EA5E9]/60 cursor-pointer transition-colors">
              <Upload size={14} />
              <span>Restore Backup</span>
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

      {/* Clear Data */}
      <div className="rounded-xl border border-red-500/30 bg-[#111827] p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-semibold text-[#EF4444]">Clear Local Data</h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Permanently remove all saved trades, playbooks, and screenshots from this browser.
          </p>
        </div>

        {!confirmReset ? (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg border border-red-500/40 text-xs font-semibold text-[#EF4444] hover:bg-red-500/10"
          >
            <Trash2 size={14} />
            <span>Clear All Data</span>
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
              Confirm Clear
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
