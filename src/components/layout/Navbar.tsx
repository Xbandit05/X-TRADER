import React from 'react';
import { Lock, Plus } from 'lucide-react';
import { NavTab } from '../../types/trading.ts';
import { PWAInstallButton } from '../pwa/PWAControls.tsx';
import { useTradingStore } from '../../context/TradingStoreContext.tsx';

interface NavbarProps {
  activeTab: NavTab;
  onLogTrade: () => void;
  onNavigate: (tab: NavTab) => void;
}

const TAB_TITLES: Record<NavTab, string> = {
  dashboard: 'Command Center',
  session: 'Daily Session Lock (Start My Day)',
  playbooks: 'ICC Playbooks & Cheat Sheet Builder',
  checklist: 'Strict Grading, Hard Rules & Mistake Tags',
  journal: 'Trade Journal & Monthly P&L Calendar',
  grading: 'Grading Audit, Mistake Attribution & Consistency',
  challenges: 'Prop Firm Challenge Tracker',
  backup: 'ML CSV Export & Offline JSON Backup',
};

export const Navbar: React.FC<NavbarProps> = ({ activeTab, onLogTrade, onNavigate }) => {
  const { isTradeLoggingLocked } = useTradingStore();

  return (
    <header className="h-16 flex items-center justify-between gap-8 px-6 border-b border-[#1E293B] bg-[#090D16] shrink-0">
      <div className="flex items-center gap-3 min-w-0">
        <span className="text-sm font-semibold text-slate-100 whitespace-nowrap shrink-0">
          ICC BANDIT
        </span>
        <span className="text-slate-600" aria-hidden="true">/</span>
        <h1 className="text-sm font-medium text-slate-300 truncate">
          {TAB_TITLES[activeTab]}
        </h1>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <PWAInstallButton />
        {isTradeLoggingLocked ? (
          <button
            type="button"
            onClick={() => onNavigate('session')}
            className="flex items-center gap-2 px-4 py-2 rounded-lg border border-amber-500/50 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            title="Complete Start My Day pre-market ritual to unlock trade logging"
          >
            <Lock size={14} />
            <span>Start My Day to Unlock</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onLogTrade}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0EA5E9] hover:bg-[#38BDF8] text-[#090D16] text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            <Plus size={15} strokeWidth={2.5} />
            <span>Log Trade</span>
          </button>
        )}
      </div>
    </header>
  );
};
