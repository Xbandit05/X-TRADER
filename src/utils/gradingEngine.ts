/**
 * CLOUD X — Bandit Trades
 * Deterministic, Unforgiving Rule-Based Grading, Early-Exit Leak Audit,
 * Discipline Radar Scoring, Mistake Attribution, & Prop Consistency Engine
 */

import {
  ChecklistResponse,
  DailySessionLog,
  GradingConfig,
  Playbook,
  PropChallenge,
  PropChallengeMetrics,
  TradeAuditResult,
  TradeGradeLetter,
  TradeOutcome,
  TradeRecord,
} from '../types/trading.ts';

export interface GradeEvaluationInput {
  tradeId?: string;
  dateTime: string;
  riskPercent: number;
  plannedRR: number;
  realizedRR: number;
  playbookId: string;
  outcome: TradeOutcome;
  netPnl: number;
  checklistResponses: ChecklistResponse[];
}

export function hasConfiguredGradingRules(config: GradingConfig): boolean {
  const hasEnabledChecklist = config.rules.some((r) => r.enabled);
  const l = config.limits;
  const hasAnyLimit =
    l.maxRiskPercentPerTrade !== null ||
    l.minPlannedRR !== null ||
    l.maxTradesPerDay !== null ||
    l.maxLossesPerDay !== null ||
    l.maxDailyLossAmount !== null ||
    l.minRealizedRCapturePct !== null;
  return hasEnabledChecklist || hasAnyLimit;
}

export function getApplicableChecklistRules(config: GradingConfig, playbookId: string) {
  return config.rules.filter(
    (r) => r.enabled && (r.playbookId === 'ALL' || r.playbookId === playbookId)
  );
}

export function evaluateTradeStrictly(
  input: GradeEvaluationInput,
  existingTrades: TradeRecord[],
  config: GradingConfig,
  dailySessionLogForDay?: DailySessionLog
): TradeAuditResult {
  // Missed setups do not violate account P&L rules; grade as MISSED cleanly
  if (input.outcome === 'MISSED') {
    const applicable = getApplicableChecklistRules(config, input.playbookId);
    const responseMap = new Map(input.checklistResponses.map((r) => [r.ruleId, r.passed]));
    let passedCount = 0;
    let earnedWeight = 0;
    let totalWeight = 0;
    applicable.forEach((r) => {
      totalWeight += Math.max(0, r.weight);
      if (responseMap.get(r.id)) {
        passedCount += 1;
        earnedWeight += Math.max(0, r.weight);
      }
    });
    const weightedScorePct =
      totalWeight > 0
        ? Number(((earnedWeight / totalWeight) * 100).toFixed(1))
        : applicable.length > 0
        ? Number(((passedCount / applicable.length) * 100).toFixed(1))
        : 100;

    return {
      grade: 'MISSED',
      isRuleViolation: false,
      weightedScorePct,
      earnedWeight,
      totalWeight,
      hardRuleFailures: [],
      numericLimitBreaches: [],
      hasEarlyExitLeak: false,
      rCapturePct: null,
      passedRulesCount: passedCount,
      totalRulesCount: applicable.length,
      evaluatedAt: new Date().toISOString(),
    };
  }

  const hardRuleFailures: string[] = [];
  const numericLimitBreaches: string[] = [];

  // 1. Evaluate Applicable Checklist Rules (Global + Selected Playbook)
  const applicableRules = getApplicableChecklistRules(config, input.playbookId);
  const responseMap = new Map<string, boolean>();
  input.checklistResponses.forEach((resp) => {
    responseMap.set(resp.ruleId, resp.passed);
  });

  let earnedWeight = 0;
  let totalWeight = 0;
  let passedRulesCount = 0;

  applicableRules.forEach((rule) => {
    const passed = responseMap.get(rule.id) === true;
    const weight = Math.max(0, Number(rule.weight) || 0);
    totalWeight += weight;

    if (passed) {
      passedRulesCount += 1;
      earnedWeight += weight;
    } else if (rule.isHardRule) {
      hardRuleFailures.push(rule.label);
    }
  });

  // 2. Evaluate Numeric Hard Limits (Global Config + Daily Session Lock overrides if stricter)
  const { limits, thresholds } = config;

  if (
    limits.maxRiskPercentPerTrade !== null &&
    Number.isFinite(limits.maxRiskPercentPerTrade) &&
    input.riskPercent > limits.maxRiskPercentPerTrade
  ) {
    numericLimitBreaches.push(
      `Risk ${input.riskPercent.toFixed(2)}% exceeds Max Risk Limit (${limits.maxRiskPercentPerTrade.toFixed(2)}%)`
    );
  }

  if (
    limits.minPlannedRR !== null &&
    Number.isFinite(limits.minPlannedRR) &&
    input.plannedRR < limits.minPlannedRR
  ) {
    numericLimitBreaches.push(
      `Planned R:R ${input.plannedRR.toFixed(2)} is below Minimum Planned R:R (${limits.minPlannedRR.toFixed(2)})`
    );
  }

  // Group EXECUTED trades on the same calendar date (YYYY-MM-DD), excluding MISSED and self
  const tradeDay = (input.dateTime || '').slice(0, 10);
  const sameDayOtherExecuted = tradeDay
    ? existingTrades.filter(
        (t) =>
          t.id !== input.tradeId &&
          t.outcome !== 'MISSED' &&
          t.dateTime.slice(0, 10) === tradeDay
      )
    : [];

  const totalTradesOnDay = sameDayOtherExecuted.length + 1;
  if (
    limits.maxTradesPerDay !== null &&
    Number.isFinite(limits.maxTradesPerDay) &&
    totalTradesOnDay > limits.maxTradesPerDay
  ) {
    numericLimitBreaches.push(
      `Trade #${totalTradesOnDay} on ${tradeDay} exceeds Max Trades/Day (${limits.maxTradesPerDay})`
    );
  }

  const effectiveMaxLossesPerDay =
    dailySessionLogForDay?.maxDailyLossesCount !== null &&
    dailySessionLogForDay?.maxDailyLossesCount !== undefined
      ? limits.maxLossesPerDay !== null
        ? Math.min(limits.maxLossesPerDay, dailySessionLogForDay.maxDailyLossesCount)
        : dailySessionLogForDay.maxDailyLossesCount
      : limits.maxLossesPerDay;

  const lossesOnDayIncludingThis =
    sameDayOtherExecuted.filter((t) => t.outcome === 'LOSS').length +
    (input.outcome === 'LOSS' ? 1 : 0);

  if (
    effectiveMaxLossesPerDay !== null &&
    Number.isFinite(effectiveMaxLossesPerDay) &&
    input.outcome === 'LOSS' &&
    lossesOnDayIncludingThis > effectiveMaxLossesPerDay
  ) {
    numericLimitBreaches.push(
      `Daily loss #${lossesOnDayIncludingThis} on ${tradeDay} exceeds Max Losses/Day (${effectiveMaxLossesPerDay})`
    );
  }

  const effectiveMaxDailyLossDollar =
    dailySessionLogForDay?.maxDailyLossDollar !== null &&
    dailySessionLogForDay?.maxDailyLossDollar !== undefined
      ? limits.maxDailyLossAmount !== null
        ? Math.min(limits.maxDailyLossAmount, dailySessionLogForDay.maxDailyLossDollar)
        : dailySessionLogForDay.maxDailyLossDollar
      : limits.maxDailyLossAmount;

  const sameDayTotalNetPnl =
    sameDayOtherExecuted.reduce((acc, t) => acc + t.netPnl, 0) + input.netPnl;

  if (
    effectiveMaxDailyLossDollar !== null &&
    Number.isFinite(effectiveMaxDailyLossDollar) &&
    sameDayTotalNetPnl < -Math.abs(effectiveMaxDailyLossDollar)
  ) {
    numericLimitBreaches.push(
      `Daily Net Loss ($${Math.abs(sameDayTotalNetPnl).toFixed(2)}) breached Max Daily Loss ($${Math.abs(
        effectiveMaxDailyLossDollar
      ).toFixed(2)})`
    );
  }

  // 3. Early Exit / R-Leak Audit
  let rCapturePct: number | null = null;
  let hasEarlyExitLeak = false;
  let earlyExitLeakReason: string | undefined;

  if (input.plannedRR > 0 && input.outcome === 'WIN') {
    rCapturePct = Number(((input.realizedRR / input.plannedRR) * 100).toFixed(1));
    if (
      limits.minRealizedRCapturePct !== null &&
      Number.isFinite(limits.minRealizedRCapturePct) &&
      rCapturePct < limits.minRealizedRCapturePct
    ) {
      hasEarlyExitLeak = true;
      earlyExitLeakReason = `Execution / Early-Exit Leak: Captured ${rCapturePct.toFixed(
        1
      )}% of Planned R (${input.realizedRR.toFixed(2)}R / ${input.plannedRR.toFixed(
        2
      )}R; threshold ${limits.minRealizedRCapturePct}%)`;
    }
  }

  // 4. Weighted Score & Unforgiving Grade Lock
  const weightedScorePct =
    totalWeight > 0
      ? Number(((earnedWeight / totalWeight) * 100).toFixed(1))
      : applicableRules.length > 0
      ? Number(((passedRulesCount / applicableRules.length) * 100).toFixed(1))
      : 100;

  const isRuleViolation = hardRuleFailures.length > 0 || numericLimitBreaches.length > 0;

  let grade: TradeGradeLetter;
  if (isRuleViolation) {
    grade = 'F - VIOLATION';
  } else if (weightedScorePct >= thresholds.aPlusMinPct) {
    grade = 'A+';
  } else if (weightedScorePct >= thresholds.aMinPct) {
    grade = 'A';
  } else if (weightedScorePct >= thresholds.bMinPct) {
    grade = 'B';
  } else if (weightedScorePct >= thresholds.cMinPct) {
    grade = 'C';
  } else {
    grade = 'F - VIOLATION';
  }

  return {
    grade,
    isRuleViolation: grade === 'F - VIOLATION',
    weightedScorePct,
    earnedWeight,
    totalWeight,
    hardRuleFailures,
    numericLimitBreaches,
    hasEarlyExitLeak,
    rCapturePct,
    earlyExitLeakReason,
    passedRulesCount,
    totalRulesCount: applicableRules.length,
    evaluatedAt: new Date().toISOString(),
  };
}

// -------------------------------------------------------------
// RADAR DISCIPLINE SCORE (0 - 100 across 5 Deterministic Axes)
// -------------------------------------------------------------

export interface DisciplineRadarMetrics {
  overallScore: number; // 0 - 100
  axes: {
    label: string;
    score: number; // 0 - 100
    detail: string;
  }[];
}

export function computeDisciplineRadar(trades: TradeRecord[]): DisciplineRadarMetrics {
  const executed = trades.filter((t) => t.outcome !== 'MISSED');
  const n = executed.length;
  if (n === 0) {
    return {
      overallScore: 0,
      axes: [
        { label: 'Hard Rules', score: 0, detail: 'No trades' },
        { label: 'Risk Limits', score: 0, detail: 'No trades' },
        { label: 'R-Capture', score: 0, detail: 'No trades' },
        { label: 'Checklist', score: 0, detail: 'No trades' },
        { label: 'Clean Exec', score: 0, detail: 'No trades' },
      ],
    };
  }

  const hardPassPct =
    (executed.filter((t) => t.audit.hardRuleFailures.length === 0).length / n) * 100;
  const riskLimitPct =
    (executed.filter((t) => t.audit.numericLimitBreaches.length === 0).length / n) * 100;

  const winTradesWithPlanned = executed.filter(
    (t) => t.outcome === 'WIN' && t.plannedRR > 0
  );
  const rCaptureScore =
    winTradesWithPlanned.length > 0
      ? Math.min(
          100,
          winTradesWithPlanned.reduce(
            (acc, t) => acc + Math.min(100, (t.realizedRR / t.plannedRR) * 100),
            0
          ) / winTradesWithPlanned.length
        )
      : 100;

  const avgChecklistPct =
    executed.reduce((acc, t) => acc + t.audit.weightedScorePct, 0) / n;

  const noMistakeTagPct =
    (executed.filter((t) => t.mistakeTags.length === 0 && !t.audit.hasEarlyExitLeak).length /
      n) *
    100;

  const axes = [
    { label: 'Hard Rules', score: Number(hardPassPct.toFixed(1)), detail: `${hardPassPct.toFixed(0)}%` },
    { label: 'Risk Limits', score: Number(riskLimitPct.toFixed(1)), detail: `${riskLimitPct.toFixed(0)}%` },
    { label: 'R-Capture', score: Number(rCaptureScore.toFixed(1)), detail: `${rCaptureScore.toFixed(0)}%` },
    { label: 'Checklist', score: Number(avgChecklistPct.toFixed(1)), detail: `${avgChecklistPct.toFixed(0)}%` },
    { label: 'Clean Exec', score: Number(noMistakeTagPct.toFixed(1)), detail: `${noMistakeTagPct.toFixed(0)}%` },
  ];

  const overallScore = Number(
    (axes.reduce((acc, a) => acc + a.score, 0) / axes.length).toFixed(1)
  );

  return { overallScore, axes };
}

// -------------------------------------------------------------
// COST OF DISOBEDIENCE & MISTAKE ATTRIBUTION
// -------------------------------------------------------------

export interface MistakeAttributionRow {
  tag: string;
  tradesCount: number;
  losingTradesCount: number;
  grossCostDollars: number; // Total absolute dollars lost on losing trades with this tag
  netImpactDollars: number;
}

export function computeMistakeAttribution(trades: TradeRecord[]): MistakeAttributionRow[] {
  const executed = trades.filter((t) => t.outcome !== 'MISSED');
  const map = new Map<
    string,
    { count: number; lossCount: number; grossCost: number; netImpact: number }
  >();

  executed.forEach((t) => {
    const tags = new Set(t.mistakeTags);
    if (t.audit.isRuleViolation) {
      tags.add('Rule Violation (Grade F)');
    }
    if (t.audit.hasEarlyExitLeak) {
      tags.add('Early-Exit / R-Leak');
    }

    tags.forEach((tag) => {
      const prev = map.get(tag) || { count: 0, lossCount: 0, grossCost: 0, netImpact: 0 };
      const lost = t.netPnl < 0 ? Math.abs(t.netPnl) : 0;
      map.set(tag, {
        count: prev.count + 1,
        lossCount: prev.lossCount + (t.netPnl < 0 ? 1 : 0),
        grossCost: prev.grossCost + lost,
        netImpact: prev.netImpact + t.netPnl,
      });
    });
  });

  return Array.from(map.entries())
    .map(([tag, info]) => ({
      tag,
      tradesCount: info.count,
      losingTradesCount: info.lossCount,
      grossCostDollars: info.grossCost,
      netImpactDollars: info.netImpact,
    }))
    .sort((a, b) => b.grossCostDollars - a.grossCostDollars);
}

// -------------------------------------------------------------
// PLAYBOOK STATS (Executed vs Missed Setups Isolated)
// -------------------------------------------------------------

export interface PlaybookStats {
  playbook: Playbook;
  executedCount: number;
  missedCount: number;
  winsCount: number;
  winRatePct: number;
  netPnl: number;
  profitFactor: number;
  avgPlannedRR: number;
  avgRealizedRR: number;
  adherencePct: number;
}

export function computePlaybookStats(
  playbook: Playbook,
  trades: TradeRecord[]
): PlaybookStats {
  const pbTrades = trades.filter((t) => t.playbookId === playbook.id);
  const executed = pbTrades.filter((t) => t.outcome !== 'MISSED');
  const missed = pbTrades.filter((t) => t.outcome === 'MISSED');

  const count = executed.length;
  const wins = executed.filter((t) => t.outcome === 'WIN').length;
  const netPnl = executed.reduce((acc, t) => acc + t.netPnl, 0);
  const grossProfit = executed
    .filter((t) => t.netPnl > 0)
    .reduce((acc, t) => acc + t.netPnl, 0);
  const grossLoss = executed
    .filter((t) => t.netPnl < 0)
    .reduce((acc, t) => acc + Math.abs(t.netPnl), 0);
  const violations = executed.filter((t) => t.audit.isRuleViolation).length;

  return {
    playbook,
    executedCount: count,
    missedCount: missed.length,
    winsCount: wins,
    winRatePct: count > 0 ? (wins / count) * 100 : 0,
    netPnl,
    profitFactor: grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? Infinity : 0,
    avgPlannedRR:
      count > 0 ? executed.reduce((acc, t) => acc + t.plannedRR, 0) / count : 0,
    avgRealizedRR:
      count > 0 ? executed.reduce((acc, t) => acc + t.realizedRR, 0) / count : 0,
    adherencePct: count > 0 ? ((count - violations) / count) * 100 : 0,
  };
}

// -------------------------------------------------------------
// PROP CHALLENGE & GLOBAL CONSISTENCY (Excludes MISSED)
// -------------------------------------------------------------

export function computePropChallengeMetrics(
  challenge: PropChallenge,
  allTrades: TradeRecord[]
): PropChallengeMetrics {
  const linked = allTrades
    .filter((t) => t.accountId === challenge.id && t.outcome !== 'MISSED')
    .slice()
    .sort((a, b) => a.dateTime.localeCompare(b.dateTime));

  let runningBalance = challenge.startingBalance;
  let highWaterMark = challenge.startingBalance;
  let maxDrawdownObserved = 0;

  const dailyPnlMap = new Map<string, number>();

  linked.forEach((t) => {
    runningBalance += t.netPnl;
    if (runningBalance > highWaterMark) {
      highWaterMark = runningBalance;
    }
    const baseRef =
      challenge.drawdownType === 'trailing' ? highWaterMark : challenge.startingBalance;
    const dd = Math.max(0, baseRef - runningBalance);
    if (dd > maxDrawdownObserved) {
      maxDrawdownObserved = dd;
    }
    const day = t.dateTime.slice(0, 10);
    dailyPnlMap.set(day, (dailyPnlMap.get(day) || 0) + t.netPnl);
  });

  const netProfit = runningBalance - challenge.startingBalance;
  const profitTargetAmount = (challenge.startingBalance * challenge.profitTargetPct) / 100;
  const profitProgressPct =
    profitTargetAmount > 0 ? Math.max(0, (netProfit / profitTargetAmount) * 100) : 0;

  const dailyDrawdownLimitAmount =
    (challenge.startingBalance * challenge.dailyDrawdownLimitPct) / 100;
  const maxDrawdownLimitAmount =
    (challenge.startingBalance * challenge.maxDrawdownLimitPct) / 100;

  const todayStr = new Date().toISOString().slice(0, 10);
  const todayNetPnl = dailyPnlMap.get(todayStr) || 0;
  const todayLoss = todayNetPnl < 0 ? Math.abs(todayNetPnl) : 0;
  const todayDrawdownUsedPct =
    dailyDrawdownLimitAmount > 0 ? (todayLoss / dailyDrawdownLimitAmount) * 100 : 0;

  let worstDailyLossAmount = 0;
  let highestDayProfit = 0;
  dailyPnlMap.forEach((dayPnl) => {
    if (dayPnl < 0 && Math.abs(dayPnl) > worstDailyLossAmount) {
      worstDailyLossAmount = Math.abs(dayPnl);
    }
    if (dayPnl > highestDayProfit) {
      highestDayProfit = dayPnl;
    }
  });

  const currentBaseRef =
    challenge.drawdownType === 'trailing' ? highWaterMark : challenge.startingBalance;
  const currentDrawdownAmount = Math.max(0, currentBaseRef - runningBalance);
  const maxDrawdownUsedPct =
    maxDrawdownLimitAmount > 0 ? (currentDrawdownAmount / maxDrawdownLimitAmount) * 100 : 0;

  const consistencyScorePct =
    netProfit > 0 ? (highestDayProfit / netProfit) * 100 : highestDayProfit > 0 ? 100 : 0;

  const isConsistencyBreached =
    netProfit > 0 &&
    challenge.consistencyCapPct > 0 &&
    consistencyScorePct > challenge.consistencyCapPct;
  const isDailyDrawdownBreached =
    dailyDrawdownLimitAmount > 0 && worstDailyLossAmount >= dailyDrawdownLimitAmount;
  const isMaxDrawdownBreached =
    maxDrawdownLimitAmount > 0 && maxDrawdownObserved >= maxDrawdownLimitAmount;

  return {
    challenge,
    linkedTradesCount: linked.length,
    currentBalance: runningBalance,
    netProfit,
    profitProgressPct,
    profitTargetAmount,
    highWaterMark,
    dailyDrawdownLimitAmount,
    worstDailyLossAmount,
    todayNetPnl,
    todayDrawdownUsedPct,
    maxDrawdownLimitAmount,
    currentDrawdownAmount,
    maxDrawdownUsedPct,
    highestDayProfit,
    consistencyScorePct,
    isConsistencyBreached,
    isDailyDrawdownBreached,
    isMaxDrawdownBreached,
  };
}

export interface GlobalConsistencySummary {
  totalCumulativeProfit: number;
  highestSingleDayProfit: number;
  highestProfitDayDate: string | null;
  consistencyScorePct: number;
  dailyProfits: { date: string; pnl: number; tradesCount: number; violationsCount: number }[];
}

export function computeGlobalConsistency(trades: TradeRecord[]): GlobalConsistencySummary {
  const executed = trades.filter((t) => t.outcome !== 'MISSED');
  const dayMap = new Map<
    string,
    { pnl: number; tradesCount: number; violationsCount: number }
  >();

  executed.forEach((t) => {
    const day = t.dateTime.slice(0, 10);
    const prev = dayMap.get(day) || { pnl: 0, tradesCount: 0, violationsCount: 0 };
    dayMap.set(day, {
      pnl: prev.pnl + t.netPnl,
      tradesCount: prev.tradesCount + 1,
      violationsCount: prev.violationsCount + (t.audit.isRuleViolation ? 1 : 0),
    });
  });

  let totalCumulativeProfit = 0;
  let highestSingleDayProfit = 0;
  let highestProfitDayDate: string | null = null;
  const dailyProfits: {
    date: string;
    pnl: number;
    tradesCount: number;
    violationsCount: number;
  }[] = [];

  Array.from(dayMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .forEach(([date, info]) => {
      totalCumulativeProfit += info.pnl;
      if (info.pnl > highestSingleDayProfit) {
        highestSingleDayProfit = info.pnl;
        highestProfitDayDate = date;
      }
      dailyProfits.push({
        date,
        pnl: info.pnl,
        tradesCount: info.tradesCount,
        violationsCount: info.violationsCount,
      });
    });

  const consistencyScorePct =
    totalCumulativeProfit > 0
      ? Number(((highestSingleDayProfit / totalCumulativeProfit) * 100).toFixed(1))
      : highestSingleDayProfit > 0
      ? 100
      : 0;

  return {
    totalCumulativeProfit,
    highestSingleDayProfit,
    highestProfitDayDate,
    consistencyScorePct,
    dailyProfits,
  };
}
