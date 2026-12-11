import React, { useState } from 'react';
import { TradingStoreProvider } from './context/TradingStoreContext.tsx';
import { NavTab, TradeRecord } from './types/trading.ts';
import { Sidebar } from './components/layout/Sidebar.tsx';
import { Navbar } from './components/layout/Navbar.tsx';
import { DashboardView } from './components/dashboard/DashboardView.tsx';
import { TradeJournalView } from './components/journal/TradeJournalView.tsx';
import { PlaybooksView } from './components/playbooks/PlaybooksView.tsx';
import { ReportsBackupView } from './components/backup/ReportsBackupView.tsx';
import { TradeEntryModal } from './components/journal/TradeEntryModal.tsx';
import { OfflineIndicator } from './components/pwa/PWAControls.tsx';

function IccBanditShell() {
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [tradeModalOpen, setTradeModalOpen] = useState(false);
  const [editingTrade, setEditingTrade] = useState<TradeRecord | null>(null);

  const handleOpenNewTrade = () => {
    setEditingTrade(null);
    setTradeModalOpen(true);
  };

  const handleEditTrade = (trade: TradeRecord) => {
    setEditingTrade(trade);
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
        <Navbar activeTab={activeTab} onLogTrade={handleOpenNewTrade} />

        <main className="flex-1 overflow-y-auto p-5 md:p-6 lg:p-8 bg-[#090D16]">
          <div className="max-w-7xl mx-auto">
            {activeTab === 'dashboard' && (
              <DashboardView
                onNavigate={setActiveTab}
                onLogTrade={handleOpenNewTrade}
              />
            )}

            {activeTab === 'journal' && (
              <TradeJournalView
                onOpenNewTrade={handleOpenNewTrade}
                onEditTrade={handleEditTrade}
              />
            )}

            {activeTab === 'playbooks' && <PlaybooksView />}

            {activeTab === 'backup' && <ReportsBackupView />}
          </div>
        </main>
      </div>

      <TradeEntryModal
        isOpen={tradeModalOpen}
        onClose={() => {
          setTradeModalOpen(false);
          setEditingTrade(null);
        }}
        editTrade={editingTrade}
      />

      <OfflineIndicator />
    </div>
  );
}

export default function App() {
  return (
    <TradingStoreProvider>
      <IccBanditShell />
    </TradingStoreProvider>
  );
}
