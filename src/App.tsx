import React, { useState } from 'react';
import { TradingStoreProvider, useTradingStore } from './context/TradingStoreContext.tsx';
import { NavTab, TradeOutcome, TradeRecord } from './types/trading.ts';
import { Sidebar } from './components/layout/Sidebar.tsx';
import { Navbar } from './components/layout/Navbar.tsx';
import { DashboardView } from './components/dashboard/DashboardView.tsx';
import { DailySessionLockView } from './components/session/DailySessionLockView.tsx';
import { PlaybooksView } from './components/playbooks/PlaybooksView.tsx';
import { ChecklistConfiguratorView } from './components/checklist/ChecklistConfiguratorView.tsx';
import { TradeJournalView } from './components/journal/TradeJournalView.tsx';
import { GradingAuditView } from './components/grading/GradingAuditView.tsx';
import { PropChallengesView } from './components/challenges/PropChallengesView.tsx';
import { ReportsBackupView } from './components/backup/ReportsBackupView.tsx';
import { TradeEntryModal } from './components/journal/TradeEntryModal.tsx';
import { OfflineIndicator } from './components/pwa/PWAControls.tsx';

function CloudXShell() {
  const { isTradeLoggingLocked } = useTradingStore();
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [tradeModalOpen, setTradeModalOpen] = useState(false);
  const [editingTrade, setEditingTrade] = useState<TradeRecord | null>(null);
  const [modalDefaultOutcome, setModalDefaultOutcome] = useState<TradeOutcome | undefined>(
    undefined
  );
  const [modalDefaultPlaybookId, setModalDefaultPlaybookId] = useState<string | undefined>(
    undefined
  );

  const handleOpenNewTrade = () => {
    if (isTradeLoggingLocked) {
      setActiveTab('session');
      return;
    }
    setEditingTrade(null);
    setModalDefaultOutcome(undefined);
    setModalDefaultPlaybookId(undefined);
    setTradeModalOpen(true);
  };

  const handleLogMissedSetup = (playbookId: string) => {
    setEditingTrade(null);
    setModalDefaultOutcome('MISSED');
    setModalDefaultPlaybookId(playbookId);
    setTradeModalOpen(true);
  };

  const handleEditTrade = (trade: TradeRecord) => {
    setEditingTrade(trade);
    setModalDefaultOutcome(undefined);
    setModalDefaultPlaybookId(undefined);
    setTradeModalOpen(true);
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#090D16] text-slate-100">
      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        collapsed={sidebarCollapsed}
        setCollapsed={setSidebarCollapsed}
      />

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Navbar
          activeTab={activeTab}
          onLogTrade={handleOpenNewTrade}
          onNavigate={setActiveTab}
        />

        <main className="flex-1 overflow-y-auto p-5 md:p-6 lg:p-8 bg-[#090D16]">
          <div className="max-w-7xl mx-auto">
            {activeTab === 'dashboard' && (
              <DashboardView
                onNavigate={setActiveTab}
                onLogTrade={handleOpenNewTrade}
              />
            )}

            {activeTab === 'session' && <DailySessionLockView />}

            {activeTab === 'playbooks' && (
              <PlaybooksView
                onLogMissedSetup={handleLogMissedSetup}
                onEditTrade={handleEditTrade}
              />
            )}

            {activeTab === 'checklist' && <ChecklistConfiguratorView />}

            {activeTab === 'journal' && (
              <TradeJournalView
                onOpenNewTrade={handleOpenNewTrade}
                onEditTrade={handleEditTrade}
                onNavigate={setActiveTab}
              />
            )}

            {activeTab === 'grading' && <GradingAuditView />}

            {activeTab === 'challenges' && <PropChallengesView />}

            {activeTab === 'backup' && <ReportsBackupView />}
          </div>
        </main>
      </div>

      <TradeEntryModal
        isOpen={tradeModalOpen}
        onClose={() => {
          setTradeModalOpen(false);
          setEditingTrade(null);
          setModalDefaultOutcome(undefined);
          setModalDefaultPlaybookId(undefined);
        }}
        editTrade={editingTrade}
        defaultOutcome={modalDefaultOutcome}
        defaultPlaybookId={modalDefaultPlaybookId}
        onNavigate={setActiveTab}
      />

      <OfflineIndicator />
    </div>
  );
}

export default function App() {
  return (
    <TradingStoreProvider>
      <CloudXShell />
    </TradingStoreProvider>
  );
}
