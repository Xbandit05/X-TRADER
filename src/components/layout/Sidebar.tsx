import React from 'react';
import {
  LayoutDashboard,
  Sunrise,
  BookOpen,
  ListChecks,
  CalendarDays,
  Scale,
  Trophy,
  Archive,
  ChevronLeft,
  ChevronRight,
  Lock,
} from 'lucide-react';
import { NavTab } from '../../types/trading.ts';
import { Logo } from '../common/Logo.tsx';
import { useTradingStore } from '../../context/TradingStoreContext.tsx';

interface SidebarProps {
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  collapsed: boolean;
  setCollapsed: (c: boolean) => void;
}

const NAV_ITEMS: { id: NavTab; label: string; icon: React.ElementType }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'session', label: 'Start My Day', icon: Sunrise },
  { id: 'playbooks', label: 'ICC Playbooks', icon: BookOpen },
  { id: 'checklist', label: 'Strict Rules & Tags', icon: ListChecks },
  { id: 'journal', label: 'Journal & Calendar', icon: CalendarDays },
  { id: 'grading', label: 'Grading & Leaks', icon: Scale },
  { id: 'challenges', label: 'Prop Challenges', icon: Trophy },
  { id: 'backup', label: 'Reports & Backup', icon: Archive },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  setActiveTab,
  collapsed,
  setCollapsed,
}) => {
  const { isTradeLoggingLocked } = useTradingStore();

  return (
    <aside
      className={`flex flex-col shrink-0 border-r border-[#1E293B] bg-[#090D16] transition-all duration-200 select-none ${
        collapsed ? 'w-[72px]' : 'w-64'
      }`}
    >
      <div className="h-16 flex items-center justify-between px-4 border-b border-[#1E293B]">
        <button
          type="button"
          onClick={() => setActiveTab('dashboard')}
          className="text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9] rounded-lg"
        >
          <Logo compact={collapsed} />
        </button>

        <button
          type="button"
          onClick={() => setCollapsed(!collapsed)}
          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-[#111827] transition-colors"
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto py-4 px-2.5 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          const showLockHint = item.id === 'session' && isTradeLoggingLocked;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              title={collapsed ? item.label : undefined}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-[#111827] text-[#38BDF8] border border-[#1E293B]'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-[#111827]/60 border border-transparent'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <Icon
                  size={17}
                  className={isActive ? 'text-[#38BDF8] shrink-0' : 'text-slate-500 shrink-0'}
                />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </div>
              {!collapsed && showLockHint && (
                <Lock size={13} className="text-amber-400 shrink-0" aria-label="Session locked" />
              )}
            </button>
          );
        })}
      </nav>

      {!collapsed && (
        <div className="p-4 border-t border-[#1E293B] text-xs text-slate-500">
          <div className="font-medium text-slate-400">Offline Local Workspace</div>
          <div className="mt-1 font-mono text-[11px] text-slate-500">
            US100 · US30 · GBPUSD · GBPJPY · XAUUSD
          </div>
        </div>
      )}
    </aside>
  );
};
