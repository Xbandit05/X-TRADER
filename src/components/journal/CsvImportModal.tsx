import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileSpreadsheet,
  Upload,
  X,
} from 'lucide-react';
import { useTradingStore } from '../../context/TradingStoreContext.tsx';
import {
  TradeDirection,
  TradeOutcome,
  TradeRecord,
  TradingSession,
} from '../../types/trading.ts';
import { getApplicableChecklistRules } from '../../utils/gradingEngine.ts';

interface CsvImportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type FieldKey =
  | 'dateTime'
  | 'exitDateTime'
  | 'market'
  | 'direction'
  | 'entryPrice'
  | 'stopLoss'
  | 'takeProfit'
  | 'lotSize'
  | 'commission'
  | 'netPnl'
  | 'riskPercent'
  | 'plannedRR'
  | 'realizedRR'
  | 'session'
  | 'notes';

function parseCsvMatrix(text: string): string[][] {
  const lines = text
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .filter((l) => l.trim().length > 0);
  if (lines.length === 0) return [];

  // Auto-detect delimiter (, or ;)
  const firstLine = lines[0];
  const commaCount = (firstLine.match(/,/g) || []).length;
  const semiCount = (firstLine.match(/;/g) || []).length;
  const delimiter = semiCount > commaCount ? ';' : ',';

  return lines.map((line) => {
    const row: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === delimiter && !inQuotes) {
        row.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    row.push(current.trim());
    return row;
  });
}

function normalizeBrokerSymbol(raw: string): string {
  const clean = raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!clean) return 'US100';
  if (/^(NAS100|USTEC|NDX100|NDX|NQ|US100)/.test(clean)) return 'US100';
  if (/^(US30|DJ30|WS30|DJI|YM)/.test(clean)) return 'US30';
  if (/^(GOLD|XAUUSD|XAU)/.test(clean)) return 'XAUUSD';
  if (clean.startsWith('GBPUSD')) return 'GBPUSD';
  if (clean.startsWith('GBPJPY')) return 'GBPJPY';
  return raw.trim().toUpperCase().replace(/[^A-Z0-9._-]/g, '') || 'US100';
}

function normalizeDateTime(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) {
    return new Date().toISOString().slice(0, 16);
  }
  // Convert MT4/MT5 "2026.12.10 14:35:00" -> "2026-12-10T14:35"
  const mtMatch = trimmed.match(/^(\d{4})[./-](\d{2})[./-](\d{2})[ T](\d{2}):(\d{2})/);
  if (mtMatch) {
    return `${mtMatch[1]}-${mtMatch[2]}-${mtMatch[3]}T${mtMatch[4]}:${mtMatch[5]}`;
  }
  const dateOnly = trimmed.match(/^(\d{4})[./-](\d{2})[./-](\d{2})$/);
  if (dateOnly) {
    return `${dateOnly[1]}-${dateOnly[2]}-${dateOnly[3]}T09:30`;
  }
  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    const offset = parsed.getTimezoneOffset() * 60000;
    return new Date(parsed.getTime() - offset).toISOString().slice(0, 16);
  }
  return new Date().toISOString().slice(0, 16);
}

function inferSessionFromDateTime(dt: string): TradingSession {
  const hour = Number(dt.slice(11, 13));
  if (!Number.isFinite(hour)) return 'New York AM';
  if (hour >= 0 && hour < 7) return 'Asian';
  if (hour >= 7 && hour < 12) return 'London';
  if (hour >= 12 && hour < 16) return 'New York AM';
  if (hour >= 16 && hour < 21) return 'New York PM';
  return 'Custom';
}

function parseNumberSafe(raw: string | undefined): number {
  if (!raw) return 0;
  const cleaned = raw.replace(/[^0-9.-]/g, '');
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : 0;
}

function autoDetectMapping(headers: string[]): Record<FieldKey, number> {
  const findIdx = (patterns: RegExp[]) =>
    headers.findIndex((h) => patterns.some((p) => p.test(h.toLowerCase())));

  return {
    dateTime: findIdx([/open.?time/, /entry.?time/, /^datetime$/, /^date$/, /^time$/]),
    exitDateTime: findIdx([/close.?time/, /exit.?time/]),
    market: findIdx([/symbol/, /instrument/, /pair/, /market/, /asset/]),
    direction: findIdx([/^type$/, /^side$/, /direction/, /action/]),
    entryPrice: findIdx([/open.?price/, /entry.?price/, /^entry$/, /^price$/]),
    stopLoss: findIdx([/^s\/?l$/, /stop.?loss/, /^stop$/]),
    takeProfit: findIdx([/^t\/?p$/, /take.?profit/, /^target$/]),
    lotSize: findIdx([/volume/, /lots?/, /^size$/, /^qty$/]),
    commission: findIdx([/commiss/, /fee/, /swap/]),
    netPnl: findIdx([/net.?pnl/, /profit/, /^pnl$/, /gain/]),
    riskPercent: findIdx([/risk.?pct/, /risk.?%/, /^risk$/]),
    plannedRR: findIdx([/planned.?rr/, /planned.?r/, /^rr$/]),
    realizedRR: findIdx([/realized.?rr/, /realized.?r/]),
    session: findIdx([/session/]),
    notes: findIdx([/note/, /comment/, /memo/]),
  };
}

export const CsvImportModal: React.FC<CsvImportModalProps> = ({ isOpen, onClose }) => {
  const {
    playbooks,
    propChallenges,
    gradingConfig,
    allMarkets,
    addCustomMarket,
    importTrades,
  } = useTradingStore();

  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<string[][]>([]);
  const [mapping, setMapping] = useState<Record<FieldKey, number>>({
    dateTime: -1,
    exitDateTime: -1,
    market: -1,
    direction: -1,
    entryPrice: -1,
    stopLoss: -1,
    takeProfit: -1,
    lotSize: -1,
    commission: -1,
    netPnl: -1,
    riskPercent: -1,
    plannedRR: -1,
    realizedRR: -1,
    session: -1,
    notes: -1,
  });

  const [accountSelection, setAccountSelection] = useState(
    () => propChallenges[0]?.id || 'personal'
  );
  const [customAccountName, setCustomAccountName] = useState(
    () => propChallenges[0]?.name || 'Broker Import'
  );
  const [playbookId, setPlaybookId] = useState('');
  const [defaultRiskPct, setDefaultRiskPct] = useState('1.0');
  const [parseError, setParseError] = useState<string | null>(null);

  const previewDrafts = useMemo(() => {
    if (rows.length === 0) return [];
    const selectedChallenge = propChallenges.find((c) => c.id === accountSelection);
    const accountId = selectedChallenge ? selectedChallenge.id : 'personal';
    const accountName = selectedChallenge
      ? selectedChallenge.name
      : customAccountName.trim() || 'Broker Import';
    const selectedPb = playbooks.find((p) => p.id === playbookId);
    const applicableRules = getApplicableChecklistRules(gradingConfig, playbookId);

    return rows
      .filter((r) => r.some((cell) => cell.length > 0))
      .map((row): Omit<TradeRecord, 'id' | 'audit' | 'createdAt' | 'updatedAt'> => {
        const dt =
          mapping.dateTime >= 0
            ? normalizeDateTime(row[mapping.dateTime] || '')
            : new Date().toISOString().slice(0, 16);
        const exitDt =
          mapping.exitDateTime >= 0 && row[mapping.exitDateTime]
            ? normalizeDateTime(row[mapping.exitDateTime])
            : undefined;

        const marketRaw = mapping.market >= 0 ? row[mapping.market] || '' : 'US100';
        const market = normalizeBrokerSymbol(marketRaw);

        const dirRaw = (mapping.direction >= 0 ? row[mapping.direction] || '' : 'BUY').toUpperCase();
        const direction: TradeDirection =
          dirRaw.includes('SELL') || dirRaw.includes('SHORT') || dirRaw === '-1'
            ? 'SELL'
            : 'BUY';

        const entryPrice = mapping.entryPrice >= 0 ? parseNumberSafe(row[mapping.entryPrice]) : 0;
        const stopLoss = mapping.stopLoss >= 0 ? parseNumberSafe(row[mapping.stopLoss]) : 0;
        const takeProfit = mapping.takeProfit >= 0 ? parseNumberSafe(row[mapping.takeProfit]) : 0;
        const lotSize = mapping.lotSize >= 0 ? parseNumberSafe(row[mapping.lotSize]) : undefined;
        const commission =
          mapping.commission >= 0 ? Math.abs(parseNumberSafe(row[mapping.commission])) : undefined;
        const netPnl = mapping.netPnl >= 0 ? parseNumberSafe(row[mapping.netPnl]) : 0;

        let plannedRR =
          mapping.plannedRR >= 0 ? parseNumberSafe(row[mapping.plannedRR]) : 0;
        if (plannedRR <= 0 && entryPrice > 0 && stopLoss > 0 && takeProfit > 0) {
          const riskDist = Math.abs(entryPrice - stopLoss);
          const rewardDist = Math.abs(takeProfit - entryPrice);
          if (riskDist > 0) plannedRR = Number((rewardDist / riskDist).toFixed(2));
        }
        if (plannedRR <= 0) plannedRR = 2.0;

        const outcome: TradeOutcome = netPnl > 0 ? 'WIN' : netPnl < 0 ? 'LOSS' : 'BE';

        let realizedRR =
          mapping.realizedRR >= 0 ? parseNumberSafe(row[mapping.realizedRR]) : 0;
        if (mapping.realizedRR < 0) {
          realizedRR = outcome === 'WIN' ? plannedRR : outcome === 'LOSS' ? -1 : 0;
        }

        const riskPercent =
          mapping.riskPercent >= 0 && row[mapping.riskPercent]
            ? parseNumberSafe(row[mapping.riskPercent])
            : Number(defaultRiskPct) || 1.0;

        const sessionRaw = mapping.session >= 0 ? (row[mapping.session] || '').trim() : '';
        const session: TradingSession =
          sessionRaw === 'Asian' ||
          sessionRaw === 'London' ||
          sessionRaw === 'New York AM' ||
          sessionRaw === 'New York PM' ||
          sessionRaw === 'Custom'
            ? sessionRaw
            : inferSessionFromDateTime(dt);

        const executionNotes =
          mapping.notes >= 0 ? row[mapping.notes] || 'Imported via CSV' : 'Imported via CSV';

        return {
          dateTime: dt,
          exitDateTime: exitDt,
          market,
          session,
          direction,
          entryPrice,
          stopLoss,
          takeProfit,
          lotSize: lotSize && lotSize > 0 ? lotSize : undefined,
          commission: commission && commission > 0 ? commission : undefined,
          plannedRR,
          realizedRR,
          riskPercent,
          accountId,
          accountName,
          playbookId: selectedPb?.id || '',
          playbookName: selectedPb?.name || 'Unassigned',
          mistakeTags: [],
          checklistResponses: applicableRules.map((rule) => ({
            ruleId: rule.id,
            label: rule.label,
            category: rule.category,
            isHardRule: rule.isHardRule,
            weight: rule.weight,
            passed: false,
          })),
          outcome,
          netPnl,
          executionNotes,
        };
      });
  }, [
    rows,
    mapping,
    propChallenges,
    accountSelection,
    customAccountName,
    playbooks,
    playbookId,
    gradingConfig,
    defaultRiskPct,
  ]);

  if (!isOpen) return null;

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setParseError(null);
    try {
      const text = await file.text();
      const matrix = parseCsvMatrix(text);
      if (matrix.length < 2) {
        setParseError('CSV must contain a header row and at least one trade row.');
        return;
      }
      const hdrs = matrix[0];
      setHeaders(hdrs);
      setRows(matrix.slice(1));
      setMapping(autoDetectMapping(hdrs));
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'Unable to parse CSV file.');
    } finally {
      e.target.value = '';
    }
  };

  const handleConfirmImport = () => {
    if (previewDrafts.length === 0) return;
    previewDrafts.forEach((d) => {
      if (!allMarkets.includes(d.market)) {
        addCustomMarket(d.market);
      }
    });
    importTrades(previewDrafts);
    setHeaders([]);
    setRows([]);
    onClose();
  };

  const fieldDefs: { key: FieldKey; label: string }[] = [
    { key: 'dateTime', label: 'Entry Date/Time' },
    { key: 'market', label: 'Market / Symbol' },
    { key: 'direction', label: 'Direction (BUY/SELL)' },
    { key: 'netPnl', label: 'Net PnL ($)' },
    { key: 'entryPrice', label: 'Entry Price' },
    { key: 'stopLoss', label: 'Stop Loss' },
    { key: 'takeProfit', label: 'Take Profit' },
    { key: 'lotSize', label: 'Lot Size / Volume' },
    { key: 'commission', label: 'Commission / Fees' },
    { key: 'riskPercent', label: 'Risk %' },
    { key: 'plannedRR', label: 'Planned R:R' },
    { key: 'realizedRR', label: 'Realized R:R' },
    { key: 'exitDateTime', label: 'Exit Date/Time' },
    { key: 'session', label: 'Session' },
    { key: 'notes', label: 'Notes / Comment' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 overflow-y-auto">
      <div className="w-full max-w-4xl rounded-xl border border-[#1E293B] bg-[#111827] shadow-2xl my-6 overflow-hidden">
        <div className="px-6 py-4 border-b border-[#1E293B] flex items-center justify-between bg-[#090D16]">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet size={18} className="text-[#38BDF8]" />
            <div>
              <h2 className="text-base font-semibold text-slate-100">
                Broker CSV Trade Importer
              </h2>
              <p className="text-xs text-slate-400">
                Auto-maps MT4/MT5/cTrader/TradingView CSVs, normalizes broker aliases (NAS100 → US100, GOLD → XAUUSD), and grades every row offline
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-6 space-y-6 max-h-[80vh] overflow-y-auto">
          {parseError && (
            <div className="rounded-lg border border-red-500/40 bg-red-950/20 px-4 py-3 text-xs text-[#EF4444] flex items-center gap-2">
              <AlertTriangle size={15} />
              <span>{parseError}</span>
            </div>
          )}

          {/* Upload File Trigger */}
          <label className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#1E293B] bg-[#090D16] py-8 px-6 cursor-pointer hover:border-[#0EA5E9]/60 transition-colors">
            <Upload size={24} className="text-[#38BDF8] mb-2" />
            <span className="text-sm font-medium text-slate-200">
              {rows.length > 0
                ? `Loaded ${rows.length} rows (${headers.length} columns) — Click to replace CSV`
                : 'Select Broker Trade History CSV'}
            </span>
            <span className="text-xs text-slate-500 mt-1">
              100% parsed locally in your browser · Supports comma or semicolon delimiters
            </span>
            <input
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={handleFileUpload}
            />
          </label>

          {headers.length > 0 && (
            <>
              {/* Account, Playbook & Default Risk Settings */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-xl border border-[#1E293B] bg-[#090D16]">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">
                    Assign Target Account
                  </label>
                  <select
                    value={accountSelection}
                    onChange={(e) => {
                      const val = e.target.value;
                      setAccountSelection(val);
                      const ch = propChallenges.find((c) => c.id === val);
                      if (ch) setCustomAccountName(ch.name);
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-[#1E293B] bg-[#111827] text-xs text-slate-100"
                  >
                    {propChallenges.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.firmName})
                      </option>
                    ))}
                    <option value="personal">Personal / Broker Import</option>
                  </select>
                  {accountSelection === 'personal' && (
                    <input
                      type="text"
                      value={customAccountName}
                      onChange={(e) => setCustomAccountName(e.target.value)}
                      className="mt-2 w-full px-2.5 py-1.5 rounded border border-[#1E293B] bg-[#111827] text-xs text-slate-100"
                    />
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">
                    Assign Playbook (Optional)
                  </label>
                  <select
                    value={playbookId}
                    onChange={(e) => setPlaybookId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#1E293B] bg-[#111827] text-xs text-slate-100"
                  >
                    <option value="">Unassigned</option>
                    {playbooks.map((pb) => (
                      <option key={pb.id} value={pb.id}>
                        {pb.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">
                    Fallback Risk % (if unmapped)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    value={defaultRiskPct}
                    onChange={(e) => setDefaultRiskPct(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#1E293B] bg-[#111827] text-xs font-mono text-slate-100"
                  />
                </div>
              </div>

              {/* Column Mapper */}
              <div className="space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  CSV Column Mapping
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                  {fieldDefs.map((f) => (
                    <div key={f.key}>
                      <label className="block text-[11px] font-medium text-slate-400 mb-1">
                        {f.label}
                      </label>
                      <select
                        value={mapping[f.key]}
                        onChange={(e) =>
                          setMapping((prev) => ({
                            ...prev,
                            [f.key]: Number(e.target.value),
                          }))
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs text-slate-200"
                      >
                        <option value={-1}>— Skip —</option>
                        {headers.map((h, i) => (
                          <option key={`${h}-${i}`} value={i}>
                            {h}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              </div>

              {/* Preview Table */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-300 flex items-center gap-1.5">
                    <CheckCircle2 size={14} className="text-[#10B981]" />
                    <span>Import Preview (First 5 of {previewDrafts.length} rows)</span>
                  </span>
                </div>
                <div className="overflow-x-auto rounded-lg border border-[#1E293B] bg-[#090D16]">
                  <table className="w-full text-left border-collapse text-xs font-mono">
                    <thead>
                      <tr className="border-b border-[#1E293B] text-slate-500">
                        <th className="py-2 px-3">Date</th>
                        <th className="py-2 px-3">Market</th>
                        <th className="py-2 px-3">Side</th>
                        <th className="py-2 px-3">Session</th>
                        <th className="py-2 px-3 text-right">Lots</th>
                        <th className="py-2 px-3 text-right">Net PnL</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1E293B]">
                      {previewDrafts.slice(0, 5).map((d, i) => (
                        <tr key={i}>
                          <td className="py-2 px-3 text-slate-300">
                            {d.dateTime.replace('T', ' ')}
                          </td>
                          <td className="py-2 px-3 font-semibold text-slate-100">{d.market}</td>
                          <td
                            className={`py-2 px-3 font-semibold ${
                              d.direction === 'BUY' ? 'text-[#10B981]' : 'text-[#EF4444]'
                            }`}
                          >
                            {d.direction}
                          </td>
                          <td className="py-2 px-3 text-slate-400 font-sans">{d.session}</td>
                          <td className="py-2 px-3 text-right text-slate-300">
                            {d.lotSize ? d.lotSize.toFixed(2) : '—'}
                          </td>
                          <td
                            className={`py-2 px-3 text-right font-semibold ${
                              d.netPnl >= 0 ? 'text-[#10B981]' : 'text-[#EF4444]'
                            }`}
                          >
                            {d.netPnl >= 0 ? '+' : '-'}${Math.abs(d.netPnl).toFixed(2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>

        <div className="px-6 py-4 border-t border-[#1E293B] bg-[#090D16] flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-[#1E293B] text-xs font-medium text-slate-300 hover:bg-[#111827]"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={previewDrafts.length === 0}
            onClick={handleConfirmImport}
            className="px-5 py-2 rounded-lg bg-[#0EA5E9] hover:bg-[#38BDF8] text-[#090D16] text-xs font-semibold disabled:opacity-40"
          >
            Import {previewDrafts.length} Trades
          </button>
        </div>
      </div>
    </div>
  );
};
