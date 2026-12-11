/**
 * CLOUD X — Bandit Trades
 * 100% Offline LocalStorage Manager, JSON Full-State Backup, & ML-Ready Executed Trades CSV Exporter
 * Blank-slate initializers only — ZERO pre-baked strategies, checklist rules, or sample data.
 */

import {
  CloudXBackupBundle,
  DailySessionLog,
  GradingConfig,
  Playbook,
  PropChallenge,
  TradeRecord,
} from '../types/trading.ts';
import {
  clearAllStoredImages,
  exportAllStoredImages,
  importAllStoredImages,
} from './imageDb.ts';

const KEYS = {
  PLAYBOOKS: 'cloudx_playbooks_v2',
  GRADING_CONFIG: 'cloudx_grading_config_v2',
  DAILY_SESSIONS: 'cloudx_daily_sessions_v2',
  PROP_CHALLENGES: 'cloudx_prop_challenges_v2',
  CUSTOM_MARKETS: 'cloudx_custom_markets_v2',
  TRADES: 'cloudx_trades_v2',
} as const;

export const EMPTY_GRADING_CONFIG: GradingConfig = {
  rules: [],
  limits: {
    maxRiskPercentPerTrade: null,
    minPlannedRR: null,
    maxTradesPerDay: null,
    maxLossesPerDay: null,
    maxDailyLossAmount: null,
    minRealizedRCapturePct: null,
  },
  thresholds: {
    aPlusMinPct: 95,
    aMinPct: 85,
    bMinPct: 70,
    cMinPct: 50,
  },
  mistakeTags: [],
  requireDailySessionLock: false,
  updatedAt: new Date().toISOString(),
};

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch (err) {
    console.warn(`Failed reading ${key} from localStorage:`, err);
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.error(`Failed writing ${key} to localStorage:`, err);
  }
}

export const storage = {
  loadPlaybooks: (): Playbook[] => readJson<Playbook[]>(KEYS.PLAYBOOKS, []),
  savePlaybooks: (items: Playbook[]) => writeJson(KEYS.PLAYBOOKS, items),

  loadGradingConfig: (): GradingConfig => {
    const loaded = readJson<GradingConfig>(KEYS.GRADING_CONFIG, EMPTY_GRADING_CONFIG);
    return {
      ...EMPTY_GRADING_CONFIG,
      ...loaded,
      limits: {
        ...EMPTY_GRADING_CONFIG.limits,
        ...(loaded.limits || {}),
      },
      thresholds: {
        ...EMPTY_GRADING_CONFIG.thresholds,
        ...(loaded.thresholds || {}),
      },
      mistakeTags: Array.isArray(loaded.mistakeTags) ? loaded.mistakeTags : [],
      rules: Array.isArray(loaded.rules) ? loaded.rules : [],
    };
  },
  saveGradingConfig: (config: GradingConfig) => writeJson(KEYS.GRADING_CONFIG, config),

  loadDailySessions: (): DailySessionLog[] =>
    readJson<DailySessionLog[]>(KEYS.DAILY_SESSIONS, []),
  saveDailySessions: (items: DailySessionLog[]) => writeJson(KEYS.DAILY_SESSIONS, items),

  loadPropChallenges: (): PropChallenge[] =>
    readJson<PropChallenge[]>(KEYS.PROP_CHALLENGES, []),
  savePropChallenges: (items: PropChallenge[]) => writeJson(KEYS.PROP_CHALLENGES, items),

  loadCustomMarkets: (): string[] => readJson<string[]>(KEYS.CUSTOM_MARKETS, []),
  saveCustomMarkets: (items: string[]) => writeJson(KEYS.CUSTOM_MARKETS, items),

  loadTrades: (): TradeRecord[] => readJson<TradeRecord[]>(KEYS.TRADES, []),
  saveTrades: (items: TradeRecord[]) => writeJson(KEYS.TRADES, items),
};

// -------------------------------------------------------------
// ML-READY EXECUTED TRADES CSV EXPORT (Python / Google Colab Ready)
// -------------------------------------------------------------

function escapeCsvField(val: string | number | boolean | null | undefined): string {
  if (val === null || val === undefined) return '';
  const str = String(val);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function generateMlReadyExecutedTradesCsv(trades: TradeRecord[]): string {
  const executed = trades
    .filter((t) => t.outcome !== 'MISSED')
    .slice()
    .sort((a, b) => a.dateTime.localeCompare(b.dateTime));

  const headers = [
    'trade_id',
    'datetime',
    'exit_datetime',
    'date',
    'hour',
    'day_of_week',
    'market',
    'session',
    'playbook_name',
    'direction',
    'direction_num',
    'entry_price',
    'stop_loss',
    'take_profit',
    'lot_size',
    'commission',
    'planned_rr',
    'realized_rr',
    'r_capture_pct',
    'is_early_exit_leak',
    'risk_pct',
    'account_name',
    'outcome',
    'outcome_num',
    'net_pnl',
    'grade',
    'is_rule_violation',
    'weighted_score_pct',
    'checklist_passed_count',
    'checklist_total_count',
    'hard_rule_failures_count',
    'numeric_limit_breaches_count',
    'mistake_tags',
    'mistake_count',
    'violated_rules_detail',
    'execution_notes',
  ];

  const rows = executed.map((t) => {
    const datePart = t.dateTime.slice(0, 10);
    const hourPart = t.dateTime.length >= 13 ? Number(t.dateTime.slice(11, 13)) : 0;
    const dow = new Date(t.dateTime).getDay();
    const directionNum = t.direction === 'BUY' ? 1 : -1;
    const outcomeNum = t.outcome === 'WIN' ? 1 : t.outcome === 'LOSS' ? -1 : 0;
    const violationsDetail = [
      ...t.audit.hardRuleFailures,
      ...t.audit.numericLimitBreaches,
    ].join(' | ');

    return [
      t.id,
      t.dateTime,
      t.exitDateTime ?? '',
      datePart,
      hourPart,
      Number.isFinite(dow) ? dow : '',
      t.market,
      t.session,
      t.playbookName,
      t.direction,
      directionNum,
      t.entryPrice,
      t.stopLoss,
      t.takeProfit,
      t.lotSize ?? '',
      t.commission ?? '',
      t.plannedRR,
      t.realizedRR,
      t.audit.rCapturePct ?? '',
      t.audit.hasEarlyExitLeak ? 1 : 0,
      t.riskPercent,
      t.accountName,
      t.outcome,
      outcomeNum,
      t.netPnl,
      t.audit.grade,
      t.audit.isRuleViolation ? 1 : 0,
      t.audit.weightedScorePct,
      t.audit.passedRulesCount,
      t.audit.totalRulesCount,
      t.audit.hardRuleFailures.length,
      t.audit.numericLimitBreaches.length,
      t.mistakeTags.join('; '),
      t.mistakeTags.length,
      violationsDetail,
      t.executionNotes,
    ]
      .map(escapeCsvField)
      .join(',');
  });

  return [headers.join(','), ...rows].join('\n');
}

// -------------------------------------------------------------
// FULL JSON BACKUP EXPORT & IMPORT (Including IndexedDB Images)
// -------------------------------------------------------------

export async function exportFullBackupBundle(): Promise<CloudXBackupBundle> {
  const images = await exportAllStoredImages().catch(() => ({}));
  return {
    schemaVersion: 2,
    appName: 'ICC BANDIT',
    exportedAt: new Date().toISOString(),
    playbooks: storage.loadPlaybooks(),
    gradingConfig: storage.loadGradingConfig(),
    dailySessionLogs: storage.loadDailySessions(),
    propChallenges: storage.loadPropChallenges(),
    customMarkets: storage.loadCustomMarkets(),
    trades: storage.loadTrades(),
    images,
  };
}

export async function importFullBackupBundle(rawJson: string): Promise<CloudXBackupBundle> {
  const parsed = JSON.parse(rawJson) as Partial<CloudXBackupBundle>;
  if (!parsed || !Array.isArray(parsed.trades)) {
    throw new Error('Invalid ICC BANDIT backup file format.');
  }

  const playbooks = Array.isArray(parsed.playbooks) ? parsed.playbooks : [];
  const gradingConfig = {
    ...EMPTY_GRADING_CONFIG,
    ...(parsed.gradingConfig || {}),
  };
  const dailySessionLogs = Array.isArray(parsed.dailySessionLogs)
    ? parsed.dailySessionLogs
    : [];
  const propChallenges = Array.isArray(parsed.propChallenges) ? parsed.propChallenges : [];
  const customMarkets = Array.isArray(parsed.customMarkets) ? parsed.customMarkets : [];
  const trades = Array.isArray(parsed.trades) ? parsed.trades : [];

  storage.savePlaybooks(playbooks);
  storage.saveGradingConfig(gradingConfig);
  storage.saveDailySessions(dailySessionLogs);
  storage.savePropChallenges(propChallenges);
  storage.saveCustomMarkets(customMarkets);
  storage.saveTrades(trades);

  await clearAllStoredImages().catch(() => undefined);
  if (parsed.images && typeof parsed.images === 'object') {
    await importAllStoredImages(parsed.images).catch(() => undefined);
  }

  return {
    schemaVersion: 2,
    appName: 'ICC BANDIT',
    exportedAt: parsed.exportedAt || new Date().toISOString(),
    playbooks,
    gradingConfig,
    dailySessionLogs,
    propChallenges,
    customMarkets,
    trades,
    images: parsed.images || {},
  };
}

export async function wipeAllWorkspaceData(): Promise<void> {
  storage.savePlaybooks([]);
  storage.saveGradingConfig({
    ...EMPTY_GRADING_CONFIG,
    updatedAt: new Date().toISOString(),
  });
  storage.saveDailySessions([]);
  storage.savePropChallenges([]);
  storage.saveCustomMarkets([]);
  storage.saveTrades([]);
  await clearAllStoredImages().catch(() => undefined);
}
