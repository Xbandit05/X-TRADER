import React from 'react';
import { Plus } from 'lucide-react';
import { NavTab } from '../../types/trading.ts';
import { PWAInstallButton } from '../pwa/PWAControls.tsx';

interface NavbarProps {
  activeTab: NavTab;
  onLogTrade: () => void;
}

const TAB_TITLES: Record<NavTab, string> = {
  dashboard: 'Dashboard',
  journal: 'Trade Journal & P&L Calendar',
  playbooks: 'Playbooks & Notes',
  backup: 'Export & Backup',
};

export const Navbar: React.FC<NavbarProps> = ({ activeTab, onLogTrade }) => {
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
        <button
          type="button"
          onClick={onLogTrade}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0EA5E9] hover:bg-[#38BDF8] text-[#090D16] text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
        >
          <Plus size={15} strokeWidth={2.5} />
          <span>Log Trade</span>
        </button>
      </div>
    </header>
  );
};
