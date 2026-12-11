/**
 * CLOUD X — Bandit Trades
 * Offline-First Reactive Store Context
 * Single source of truth for Daily Session Lock, ICC Playbooks, Strict Grading Config,
 * Mistake Tags, Prop Challenges, Custom Markets, and Audited Trade Logs.
 */

import React, { createContext, useContext, useState, useCallback, useMemo } from 'react';
import {
  CANONICAL_MARKETS,
  CheatSheetCard,
  ChecklistRule,
  DailySessionLog,
  GradingConfig,
  Playbook,
  PropChallenge,
  TradeRecord,
} from '../types/trading.ts';
import { storage, wipeAllWorkspaceData, importFullBackupBundle } from '../utils/storage.ts';
import { evaluateTradeStrictly, hasConfiguredGradingRules } from '../utils/gradingEngine.ts';
import { deleteStoredImage } from '../utils/imageDb.ts';

interface TradingStoreContextValue {
  playbooks: Playbook[];
  gradingConfig: GradingConfig;
  dailySessionLogs: DailySessionLog[];
  todayDateStr: string;
  todaySessionLog: DailySessionLog | null;
  isTradeLoggingLocked: boolean;
  propChallenges: PropChallenge[];
  customMarkets: string[];
  allMarkets: string[];
  trades: TradeRecord[];
  hasRulesConfigured: boolean;

  // Daily Session Lock CRUD
  saveDailySessionLog: (
    log: Omit<DailySessionLog, 'id' | 'completedAt'>
  ) => DailySessionLog;
  deleteDailySessionLog: (id: string) => void;

  // Playbook & Cheat Sheet CRUD
  addPlaybook: (name: string, phaseTag: string, description: string) => Playbook;
  updatePlaybook: (id: string, updates: Partial<Playbook>) => void;
  deletePlaybook: (id: string) => void;
  addCheatSheetCard: (
    playbookId: string,
    card: Omit<CheatSheetCard, 'id' | 'createdAt'>
  ) => void;
  deleteCheatSheetCard: (playbookId: string, cardId: string) => void;

  // Checklist, Numeric Limits, & Mistake Tags CRUD
  addChecklistRule: (rule: Omit<ChecklistRule, 'id' | 'order' | 'createdAt'>) => void;
  updateChecklistRule: (id: string, updates: Partial<ChecklistRule>) => void;
  deleteChecklistRule: (id: string) => void;
  addMistakeTag: (tag: string) => void;
  removeMistakeTag: (tag: string) => void;
  updateGradingConfig: (updates: Partial<GradingConfig>) => void;

  // Markets
  addCustomMarket: (symbol: string) => void;
  removeCustomMarket: (symbol: string) => void;

  // Prop Challenges CRUD
  addPropChallenge: (
    challenge: Omit<PropChallenge, 'id' | 'createdAt' | 'updatedAt'>
  ) => PropChallenge;
  updatePropChallenge: (id: string, updates: Partial<PropChallenge>) => void;
  deletePropChallenge: (id: string) => void;

  // Trades CRUD
  saveTrade: (
    draft: Omit<TradeRecord, 'id' | 'audit' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => TradeRecord;
  importTrades: (
    drafts: Omit<TradeRecord, 'id' | 'audit' | 'createdAt' | 'updatedAt'>[]
  ) => TradeRecord[];
  deleteTrade: (id: string) => void;

  // Backup Actions
  restoreFromBackup: (rawJson: string) => Promise<void>;
  resetAllData: () => Promise<void>;
}

const TradingStoreContext = createContext<TradingStoreContextValue | undefined>(undefined);

function getLocalTodayIsoDate(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

export const TradingStoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [playbooks, setPlaybooks] = useState<Playbook[]>(() => storage.loadPlaybooks());
  const [gradingConfig, setGradingConfig] = useState<GradingConfig>(() =>
    storage.loadGradingConfig()
  );
  const [dailySessionLogs, setDailySessionLogs] = useState<DailySessionLog[]>(() =>
    storage.loadDailySessions()
  );
  const [propChallenges, setPropChallenges] = useState<PropChallenge[]>(() =>
    storage.loadPropChallenges()
  );
  const [customMarkets, setCustomMarkets] = useState<string[]>(() =>
    storage.loadCustomMarkets()
  );
  const [trades, setTrades] = useState<TradeRecord[]>(() => storage.loadTrades());

  const todayDateStr = useMemo(() => getLocalTodayIsoDate(), []);

  const todaySessionLog = useMemo(
    () => dailySessionLogs.find((l) => l.date === todayDateStr) || null,
    [dailySessionLogs, todayDateStr]
  );

  const isTradeLoggingLocked = useMemo(
    () => gradingConfig.requireDailySessionLock && !todaySessionLog,
    [gradingConfig.requireDailySessionLock, todaySessionLog]
  );

  const allMarkets = useMemo(
    () => Array.from(new Set([...CANONICAL_MARKETS, ...customMarkets])),
    [customMarkets]
  );

  const hasRulesConfigured = useMemo(
    () => hasConfiguredGradingRules(gradingConfig),
    [gradingConfig]
  );

  // ---------------- Daily Session Lock ----------------
  const saveDailySessionLog = useCallback(
    (log: Omit<DailySessionLog, 'id' | 'completedAt'>): DailySessionLog => {
      const completed: DailySessionLog = {
        ...log,
        id: `sess_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        completedAt: new Date().toISOString(),
      };
      setDailySessionLogs((prev) => {
        const filtered = prev.filter((item) => item.date !== log.date || item.session !== log.session);
        const next = [completed, ...filtered];
        storage.saveDailySessions(next);
        return next;
      });
      return completed;
    },
    []
  );

  const deleteDailySessionLog = useCallback((id: string) => {
    setDailySessionLogs((prev) => {
      const next = prev.filter((l) => l.id !== id);
      storage.saveDailySessions(next);
      return next;
    });
  }, []);

  // ---------------- Playbooks & Cheat Sheets ----------------
  const addPlaybook = useCallback(
    (name: string, phaseTag: string, description: string): Playbook => {
      const now = new Date().toISOString();
      const pb: Playbook = {
        id: `pb_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: name.trim(),
        phaseTag: phaseTag.trim(),
        description: description.trim(),
        contentMarkdown: '',
        diagramImageIds: [],
        cheatSheetCards: [],
        createdAt: now,
        updatedAt: now,
      };
      setPlaybooks((prev) => {
        const next = [...prev, pb];
        storage.savePlaybooks(next);
        return next;
      });
      return pb;
    },
    []
  );

  const updatePlaybook = useCallback((id: string, updates: Partial<Playbook>) => {
    setPlaybooks((prev) => {
      const next = prev.map((p) =>
        p.id === id ? { ...p, ...updates, updatedAt: new Date().toISOString() } : p
      );
      storage.savePlaybooks(next);
      return next;
    });
  }, []);

  const deletePlaybook = useCallback((id: string) => {
    setPlaybooks((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target) {
        target.diagramImageIds.forEach((imgId) => deleteStoredImage(imgId).catch(() => undefined));
        target.cheatSheetCards.forEach((card) => {
          if (card.imageId) deleteStoredImage(card.imageId).catch(() => undefined);
        });
      }
      const next = prev.filter((p) => p.id !== id);
      storage.savePlaybooks(next);
      return next;
    });
  }, []);

  const addCheatSheetCard = useCallback(
    (playbookId: string, card: Omit<CheatSheetCard, 'id' | 'createdAt'>) => {
      const newCard: CheatSheetCard = {
        ...card,
        id: `card_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        createdAt: new Date().toISOString(),
      };
      setPlaybooks((prev) => {
        const next = prev.map((p) =>
          p.id === playbookId
            ? {
                ...p,
                cheatSheetCards: [...p.cheatSheetCards, newCard],
                updatedAt: new Date().toISOString(),
              }
            : p
        );
        storage.savePlaybooks(next);
        return next;
      });
    },
    []
  );

  const deleteCheatSheetCard = useCallback((playbookId: string, cardId: string) => {
    setPlaybooks((prev) => {
      const next = prev.map((p) => {
        if (p.id !== playbookId) return p;
        const target = p.cheatSheetCards.find((c) => c.id === cardId);
        if (target?.imageId) deleteStoredImage(target.imageId).catch(() => undefined);
        return {
          ...p,
          cheatSheetCards: p.cheatSheetCards.filter((c) => c.id !== cardId),
          updatedAt: new Date().toISOString(),
        };
      });
      storage.savePlaybooks(next);
      return next;
    });
  }, []);

  // ---------------- Grading Config & Mistake Tags ----------------
  const addChecklistRule = useCallback(
    (rule: Omit<ChecklistRule, 'id' | 'order' | 'createdAt'>) => {
      setGradingConfig((prev) => {
        const newRule: ChecklistRule = {
          ...rule,
          id: `rule_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          order: prev.rules.length + 1,
          createdAt: new Date().toISOString(),
        };
        const next: GradingConfig = {
          ...prev,
          rules: [...prev.rules, newRule],
          updatedAt: new Date().toISOString(),
        };
        storage.saveGradingConfig(next);
        return next;
      });
    },
    []
  );

  const updateChecklistRule = useCallback((id: string, updates: Partial<ChecklistRule>) => {
    setGradingConfig((prev) => {
      const next: GradingConfig = {
        ...prev,
        rules: prev.rules.map((r) => (r.id === id ? { ...r, ...updates } : r)),
        updatedAt: new Date().toISOString(),
      };
      storage.saveGradingConfig(next);
      return next;
    });
  }, []);

  const deleteChecklistRule = useCallback((id: string) => {
    setGradingConfig((prev) => {
      const next: GradingConfig = {
        ...prev,
        rules: prev.rules.filter((r) => r.id !== id),
        updatedAt: new Date().toISOString(),
      };
      storage.saveGradingConfig(next);
      return next;
    });
  }, []);

  const addMistakeTag = useCallback((tag: string) => {
    const clean = tag.trim();
    if (!clean) return;
    setGradingConfig((prev) => {
      if (prev.mistakeTags.some((t) => t.toLowerCase() === clean.toLowerCase())) return prev;
      const next: GradingConfig = {
        ...prev,
        mistakeTags: [...prev.mistakeTags, clean],
        updatedAt: new Date().toISOString(),
      };
      storage.saveGradingConfig(next);
      return next;
    });
  }, []);

  const removeMistakeTag = useCallback((tag: string) => {
    setGradingConfig((prev) => {
      const next: GradingConfig = {
        ...prev,
        mistakeTags: prev.mistakeTags.filter((t) => t !== tag),
        updatedAt: new Date().toISOString(),
      };
      storage.saveGradingConfig(next);
      return next;
    });
  }, []);

  const updateGradingConfig = useCallback((updates: Partial<GradingConfig>) => {
    setGradingConfig((prev) => {
      const next: GradingConfig = {
        ...prev,
        ...updates,
        updatedAt: new Date().toISOString(),
      };
      storage.saveGradingConfig(next);
      return next;
    });
  }, []);

  // ---------------- Custom Markets ----------------
  const addCustomMarket = useCallback((symbol: string) => {
    const clean = symbol.trim().toUpperCase().replace(/[^A-Z0-9._-]/g, '');
    if (!clean) return;
    if ((CANONICAL_MARKETS as readonly string[]).includes(clean)) return;
    setCustomMarkets((prev) => {
      if (prev.includes(clean)) return prev;
      const next = [...prev, clean];
      storage.saveCustomMarkets(next);
      return next;
    });
  }, []);

  const removeCustomMarket = useCallback((symbol: string) => {
    setCustomMarkets((prev) => {
      const next = prev.filter((m) => m !== symbol);
      storage.saveCustomMarkets(next);
      return next;
    });
  }, []);

  // ---------------- Prop Challenges ----------------
  const addPropChallenge = useCallback(
    (challenge: Omit<PropChallenge, 'id' | 'createdAt' | 'updatedAt'>): PropChallenge => {
      const now = new Date().toISOString();
      const created: PropChallenge = {
        ...challenge,
        id: `prop_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        createdAt: now,
        updatedAt: now,
      };
      setPropChallenges((prev) => {
        const next = [...prev, created];
        storage.savePropChallenges(next);
        return next;
      });
      return created;
    },
    []
  );

  const updatePropChallenge = useCallback((id: string, updates: Partial<PropChallenge>) => {
    setPropChallenges((prev) => {
      const next = prev.map((c) =>
        c.id === id ? { ...c, ...updates, updatedAt: new Date().toISOString() } : c
      );
      storage.savePropChallenges(next);
      return next;
    });
  }, []);

  const deletePropChallenge = useCallback((id: string) => {
    setPropChallenges((prev) => {
      const next = prev.filter((c) => c.id !== id);
      storage.savePropChallenges(next);
      return next;
    });
  }, []);

  // ---------------- Trades (Deterministic Grading & R-Leak Audit) ----------------
  const saveTrade = useCallback(
    (
      draft: Omit<TradeRecord, 'id' | 'audit' | 'createdAt' | 'updatedAt'>,
      existingId?: string
    ): TradeRecord => {
      const now = new Date().toISOString();
      const tradeId = existingId || `tr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const tradeDate = draft.dateTime.slice(0, 10);
      const dayLog = dailySessionLogs.find((l) => l.date === tradeDate);

      const safeNetPnl = draft.outcome === 'MISSED' ? 0 : draft.netPnl;

      const audit = evaluateTradeStrictly(
        {
          tradeId,
          dateTime: draft.dateTime,
          riskPercent: draft.riskPercent,
          plannedRR: draft.plannedRR,
          realizedRR: draft.realizedRR,
          playbookId: draft.playbookId,
          outcome: draft.outcome,
          netPnl: safeNetPnl,
          checklistResponses: draft.checklistResponses,
        },
        trades,
        gradingConfig,
        dayLog
      );

      const existing = existingId ? trades.find((t) => t.id === existingId) : undefined;
      const record: TradeRecord = {
        ...draft,
        netPnl: safeNetPnl,
        id: tradeId,
        audit,
        createdAt: existing?.createdAt || now,
        updatedAt: now,
      };

      setTrades((prev) => {
        const next = existingId
          ? prev.map((t) => (t.id === existingId ? record : t))
          : [record, ...prev];
        storage.saveTrades(next);
        return next;
      });

      return record;
    },
    [trades, gradingConfig, dailySessionLogs]
  );

  const importTrades = useCallback(
    (
      drafts: Omit<TradeRecord, 'id' | 'audit' | 'createdAt' | 'updatedAt'>[]
    ): TradeRecord[] => {
      if (drafts.length === 0) return [];
      const now = new Date().toISOString();
      const createdRecords: TradeRecord[] = [];
      let workingPool = [...trades];

      drafts.forEach((draft, idx) => {
        const tradeId = `tr_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`;
        const tradeDate = draft.dateTime.slice(0, 10);
        const dayLog = dailySessionLogs.find((l) => l.date === tradeDate);
        const safeNetPnl = draft.outcome === 'MISSED' ? 0 : draft.netPnl;

        const audit = evaluateTradeStrictly(
          {
            tradeId,
            dateTime: draft.dateTime,
            riskPercent: draft.riskPercent,
            plannedRR: draft.plannedRR,
            realizedRR: draft.realizedRR,
            playbookId: draft.playbookId,
            outcome: draft.outcome,
            netPnl: safeNetPnl,
            checklistResponses: draft.checklistResponses,
          },
          workingPool,
          gradingConfig,
          dayLog
        );

        const rec: TradeRecord = {
          ...draft,
          netPnl: safeNetPnl,
          id: tradeId,
          audit,
          createdAt: now,
          updatedAt: now,
        };
        createdRecords.push(rec);
        workingPool = [rec, ...workingPool];
      });

      setTrades((prev) => {
        const next = [...createdRecords, ...prev];
        storage.saveTrades(next);
        return next;
      });

      return createdRecords;
    },
    [trades, gradingConfig, dailySessionLogs]
  );

  const deleteTrade = useCallback((id: string) => {
    setTrades((prev) => {
      const target = prev.find((t) => t.id === id);
      if (target?.beforeScreenshotId) {
        deleteStoredImage(target.beforeScreenshotId).catch(() => undefined);
      }
      if (target?.afterScreenshotId) {
        deleteStoredImage(target.afterScreenshotId).catch(() => undefined);
      }
      const next = prev.filter((t) => t.id !== id);
      storage.saveTrades(next);
      return next;
    });
  }, []);

  // ---------------- Backup Actions ----------------
  const restoreFromBackup = useCallback(async (rawJson: string) => {
    const bundle = await importFullBackupBundle(rawJson);
    setPlaybooks(bundle.playbooks);
    setGradingConfig(bundle.gradingConfig);
    setDailySessionLogs(bundle.dailySessionLogs);
    setPropChallenges(bundle.propChallenges);
    setCustomMarkets(bundle.customMarkets);
    setTrades(bundle.trades);
  }, []);

  const resetAllData = useCallback(async () => {
    await wipeAllWorkspaceData();
    setPlaybooks([]);
    setGradingConfig(storage.loadGradingConfig());
    setDailySessionLogs([]);
    setPropChallenges([]);
    setCustomMarkets([]);
    setTrades([]);
  }, []);

  return (
    <TradingStoreContext.Provider
      value={{
        playbooks,
        gradingConfig,
        dailySessionLogs,
        todayDateStr,
        todaySessionLog,
        isTradeLoggingLocked,
        propChallenges,
        customMarkets,
        allMarkets,
        trades,
        hasRulesConfigured,
        saveDailySessionLog,
        deleteDailySessionLog,
        addPlaybook,
        updatePlaybook,
        deletePlaybook,
        addCheatSheetCard,
        deleteCheatSheetCard,
        addChecklistRule,
        updateChecklistRule,
        deleteChecklistRule,
        addMistakeTag,
        removeMistakeTag,
        updateGradingConfig,
        addCustomMarket,
        removeCustomMarket,
        addPropChallenge,
        updatePropChallenge,
        deletePropChallenge,
        saveTrade,
        importTrades,
        deleteTrade,
        restoreFromBackup,
        resetAllData,
      }}
    >
      {children}
    </TradingStoreContext.Provider>
  );
};

export function useTradingStore() {
  const ctx = useContext(TradingStoreContext);
  if (!ctx) {
    throw new Error('useTradingStore must be used within TradingStoreProvider');
  }
  return ctx;
}
