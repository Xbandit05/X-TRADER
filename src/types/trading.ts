/**
 * CLOUD X — Bandit Trades
 * Offline-First Institutional Trading Journal & Unforgiving Rulebook Data Model
 * 100% Blank-Slate: ZERO pre-baked strategies, ICC definitions, cheat sheets, or sample trades.
 */

export const CANONICAL_MARKETS = ['US100', 'US30', 'GBPUSD', 'GBPJPY', 'XAUUSD'] as const;
export type CanonicalMarket = (typeof CANONICAL_MARKETS)[number];

export type TradingSession = 'Asian' | 'London' | 'New York AM' | 'New York PM' | 'Custom';
export type TradeDirection = 'BUY' | 'SELL';
export type TradeOutcome = 'WIN' | 'LOSS' | 'BE' | 'MISSED';
export type TradeGradeLetter = 'A+' | 'A' | 'B' | 'C' | 'F - VIOLATION' | 'MISSED';

export type NavTab = 'dashboard' | 'journal' | 'playbooks' | 'backup';

// -------------------------------------------------------------
// 1. DAILY SESSION LOCK ("START MY DAY" PRE-MARKET GATE)
// -------------------------------------------------------------

export interface DailySessionLog {
  id: string;
  date: string; // YYYY-MM-DD
  session: 'London' | 'New York' | 'Asian' | 'Custom';
  htfBiasNotes: string;
  maxDailyLossDollar: number | null;
  maxDailyLossesCount: number | null;
  mentalReadinessScore: number; // 1 - 5
  mentalChecks: {
    sleptWell: boolean;
    noRevengeUrge: boolean;
    rulesReviewed: boolean;
    acceptedRisk: boolean;
  };
  readinessNote: string;
  completedAt: string;
}

// -------------------------------------------------------------
// 2. USER-AUTHORED ICC PLAYBOOKS & CHEAT SHEET BUILDER
// -------------------------------------------------------------

export interface CheatSheetCard {
  id: string;
  title: string;
  triggerCondition: string;
  invalidationCondition: string;
  executionChecklist: string[];
  notes: string;
  imageId?: string;
  createdAt: string;
}

export interface Playbook {
  id: string;
  name: string;
  phaseTag: string; // e.g., user-authored phase or category
  description: string;
  contentMarkdown: string;
  diagramImageIds: string[];
  cheatSheetCards: CheatSheetCard[];
  createdAt: string;
  updatedAt: string;
}

// -------------------------------------------------------------
// 3. STRICT GRADING, HARD RULES & MISTAKE TAGS CONFIGURATOR
// -------------------------------------------------------------

export interface ChecklistRule {
  id: string;
  label: string;
  category: string;
  playbookId: string; // 'ALL' or specific Playbook ID
  isHardRule: boolean; // Instant F - VIOLATION if unchecked
  weight: number;
  description?: string;
  enabled: boolean;
  order: number;
  createdAt: string;
}

export interface NumericLimits {
  maxRiskPercentPerTrade: number | null;
  minPlannedRR: number | null;
  maxTradesPerDay: number | null;
  maxLossesPerDay: number | null;
  maxDailyLossAmount: number | null;
  minRealizedRCapturePct: number | null; // e.g. 70 -> flags Early-Exit Leak if winning capture < 70%
}

export interface GradeThresholds {
  aPlusMinPct: number;
  aMinPct: number;
  bMinPct: number;
  cMinPct: number;
}

export interface GradingConfig {
  rules: ChecklistRule[];
  limits: NumericLimits;
  thresholds: GradeThresholds;
  mistakeTags: string[]; // User-authored mistake tags
  requireDailySessionLock: boolean; // Optional strict toggle to lock "Log Trade" until Start My Day is completed
  updatedAt: string;
}

// -------------------------------------------------------------
// 4. PROP CHALLENGES
// -------------------------------------------------------------

export interface PropChallenge {
  id: string;
  name: string;
  firmName: string;
  startingBalance: number;
  dailyDrawdownLimitPct: number;
  maxDrawdownLimitPct: number;
  drawdownType: 'static' | 'trailing';
  consistencyCapPct: number;
  profitTargetPct: number;
  status: 'active' | 'passed' | 'failed';
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PropChallengeMetrics {
  challenge: PropChallenge;
  linkedTradesCount: number;
  currentBalance: number;
  netProfit: number;
  profitProgressPct: number;
  profitTargetAmount: number;
  highWaterMark: number;
  dailyDrawdownLimitAmount: number;
  worstDailyLossAmount: number;
  todayNetPnl: number;
  todayDrawdownUsedPct: number;
  maxDrawdownLimitAmount: number;
  currentDrawdownAmount: number;
  maxDrawdownUsedPct: number;
  highestDayProfit: number;
  consistencyScorePct: number;
  isConsistencyBreached: boolean;
  isDailyDrawdownBreached: boolean;
  isMaxDrawdownBreached: boolean;
}

// -------------------------------------------------------------
// 5. TRADE JOURNAL & DETERMINISTIC AUDIT
// -------------------------------------------------------------

export interface ChecklistResponse {
  ruleId: string;
  label: string;
  category: string;
  isHardRule: boolean;
  weight: number;
  passed: boolean;
}

export interface TradeAuditResult {
  grade: TradeGradeLetter;
  isRuleViolation: boolean;
  weightedScorePct: number;
  earnedWeight: number;
  totalWeight: number;
  hardRuleFailures: string[];
  numericLimitBreaches: string[];
  hasEarlyExitLeak: boolean;
  rCapturePct: number | null;
  earlyExitLeakReason?: string;
  passedRulesCount: number;
  totalRulesCount: number;
  evaluatedAt: string;
}

export interface TradeRecord {
  id: string;
  dateTime: string; // YYYY-MM-DDTHH:mm
  exitDateTime?: string; // Optional YYYY-MM-DDTHH:mm for hold duration
  market: string;
  session: TradingSession;
  direction: TradeDirection;
  entryPrice: number;
  stopLoss: number;
  takeProfit: number;
  lotSize?: number;
  commission?: number;
  plannedRR: number;
  realizedRR: number;
  riskPercent: number;
  accountId: string;
  accountName: string;
  playbookId: string;
  playbookName: string;
  mistakeTags: string[];
  checklistResponses: ChecklistResponse[];
  outcome: TradeOutcome;
  netPnl: number; // Forced to 0 for MISSED setups
  beforeScreenshotId?: string;
  afterScreenshotId?: string;
  executionNotes: string;
  audit: TradeAuditResult;
  createdAt: string;
  updatedAt: string;
}

// -------------------------------------------------------------
// 6. FULL OFFLINE BACKUP SCHEMA
// -------------------------------------------------------------

export interface CloudXBackupBundle {
  schemaVersion: 2;
  appName: 'ICC BANDIT' | 'CLOUD X — Bandit Trades';
  exportedAt: string;
  playbooks: Playbook[];
  gradingConfig: GradingConfig;
  dailySessionLogs: DailySessionLog[];
  propChallenges: PropChallenge[];
  customMarkets: string[];
  trades: TradeRecord[];
  images: Record<string, string>;
}
