import React, { useState, useEffect } from 'react';
import { ImagePlus, Plus, Trash2, X } from 'lucide-react';
import {
  TradeDirection,
  TradeOutcome,
  TradeRecord,
  TradingSession,
} from '../../types/trading.ts';
import { useTradingStore } from '../../context/TradingStoreContext.tsx';
import { readFileAsDataUrl, saveStoredImage } from '../../utils/imageDb.ts';
import { StoredImage } from '../common/StoredImage.tsx';

interface TradeEntryModalProps {
  isOpen: boolean;
  onClose: () => void;
  editTrade?: TradeRecord | null;
}

const SESSIONS: TradingSession[] = [
  'Asian',
  'London',
  'New York AM',
  'New York PM',
  'Custom',
];

export const TradeEntryModal: React.FC<TradeEntryModalProps> = ({
  isOpen,
  onClose,
  editTrade,
}) => {
  const { allMarkets, addCustomMarket, playbooks, saveTrade } = useTradingStore();

  const [dateTime, setDateTime] = useState('');
  const [market, setMarket] = useState('US100');
  const [newCustomPair, setNewCustomPair] = useState('');
  const [showCustomPairInput, setShowCustomPairInput] = useState(false);

  const [session, setSession] = useState<TradingSession>('New York AM');
  const [direction, setDirection] = useState<TradeDirection>('BUY');
  const [playbookId, setPlaybookId] = useState('');

  const [entryPrice, setEntryPrice] = useState('');
  const [stopLoss, setStopLoss] = useState('');
  const [takeProfit, setTakeProfit] = useState('');
  const [plannedRR, setPlannedRR] = useState('2.0');
  const [riskPercent, setRiskPercent] = useState('1.0');
  const [lotSize, setLotSize] = useState('');

  const [outcome, setOutcome] = useState<TradeOutcome>('WIN');
  const [netPnl, setNetPnl] = useState('');
  const [accountName, setAccountName] = useState('Main Account');
  const [screenshotId, setScreenshotId] = useState<string | undefined>(undefined);
  const [executionNotes, setExecutionNotes] = useState('');

  useEffect(() => {
    if (!isOpen) return;

    if (editTrade) {
      setDateTime(editTrade.dateTime);
      setMarket(editTrade.market);
      setSession(editTrade.session);
      setDirection(editTrade.direction);
      setPlaybookId(editTrade.playbookId || '');
      setEntryPrice(editTrade.entryPrice ? String(editTrade.entryPrice) : '');
      setStopLoss(editTrade.stopLoss ? String(editTrade.stopLoss) : '');
      setTakeProfit(editTrade.takeProfit ? String(editTrade.takeProfit) : '');
      setPlannedRR(String(editTrade.plannedRR || 2.0));
      setRiskPercent(String(editTrade.riskPercent || 1.0));
      setLotSize(editTrade.lotSize ? String(editTrade.lotSize) : '');
      setOutcome(editTrade.outcome === 'MISSED' ? 'BE' : editTrade.outcome);
      setNetPnl(String(editTrade.netPnl));
      setAccountName(editTrade.accountName || 'Main Account');
      setScreenshotId(editTrade.beforeScreenshotId || editTrade.afterScreenshotId);
      setExecutionNotes(editTrade.executionNotes);
    } else {
      const nowLocal = new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16);
      setDateTime(nowLocal);
      setMarket(allMarkets[0] || 'US100');
      setSession('New York AM');
      setDirection('BUY');
      setPlaybookId(playbooks[0]?.id || '');
      setEntryPrice('');
      setStopLoss('');
      setTakeProfit('');
      setPlannedRR('2.0');
      setRiskPercent('1.0');
      setLotSize('');
      setOutcome('WIN');
      setNetPnl('');
      setAccountName('Main Account');
      setScreenshotId(undefined);
      setExecutionNotes('');
    }
  }, [isOpen, editTrade, allMarkets, playbooks]);

  if (!isOpen) return null;

  const handleAutoCalcRR = () => {
    const e = Number(entryPrice);
    const sl = Number(stopLoss);
    const tp = Number(takeProfit);
    if (!Number.isFinite(e) || !Number.isFinite(sl) || !Number.isFinite(tp)) return;
    const risk = Math.abs(e - sl);
    const reward = Math.abs(tp - e);
    if (risk > 0) {
      setPlannedRR((reward / risk).toFixed(2));
    }
  };

  const handleUploadScreenshot = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const id = `tr_img_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      await saveStoredImage(id, dataUrl);
      setScreenshotId(id);
    } catch (err) {
      console.error('Failed to store screenshot:', err);
    } finally {
      e.target.value = '';
    }
  };

  const handleAddPair = () => {
    if (!newCustomPair.trim()) return;
    const clean = newCustomPair.trim().toUpperCase().replace(/[^A-Z0-9._-]/g, '');
    if (clean) {
      addCustomMarket(clean);
      setMarket(clean);
    }
    setNewCustomPair('');
    setShowCustomPairInput(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const selectedPb = playbooks.find((p) => p.id === playbookId);
    const rrNum = Number(plannedRR) || 0;
    const realized = outcome === 'WIN' ? rrNum : outcome === 'LOSS' ? -1 : 0;

    saveTrade(
      {
        dateTime,
        market,
        session,
        direction,
        entryPrice: Number(entryPrice) || 0,
        stopLoss: Number(stopLoss) || 0,
        takeProfit: Number(takeProfit) || 0,
        lotSize: lotSize ? Number(lotSize) || undefined : undefined,
        plannedRR: rrNum,
        realizedRR: realized,
        riskPercent: Number(riskPercent) || 0,
        accountId: 'personal',
        accountName: accountName.trim() || 'Main Account',
        playbookId: selectedPb?.id || '',
        playbookName: selectedPb?.name || 'General',
        mistakeTags: editTrade?.mistakeTags || [],
        checklistResponses: editTrade?.checklistResponses || [],
        outcome,
        netPnl: Number(netPnl) || 0,
        beforeScreenshotId: screenshotId,
        afterScreenshotId: editTrade?.afterScreenshotId,
        executionNotes: executionNotes.trim(),
      },
      editTrade?.id
    );
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 overflow-y-auto">
      <div className="w-full max-w-3xl rounded-xl border border-[#1E293B] bg-[#111827] shadow-2xl my-6 overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#1E293B] flex items-center justify-between bg-[#090D16]">
          <h2 className="text-base font-semibold text-slate-100">
            {editTrade ? 'Edit Trade' : 'Log New Trade'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[82vh] overflow-y-auto">
          {/* Primary Parameters */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">
                Date &amp; Time
              </label>
              <input
                type="datetime-local"
                value={dateTime}
                onChange={(e) => setDateTime(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs font-mono text-slate-100 focus:outline-none focus:border-[#0EA5E9]"
                required
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-slate-400">Market</label>
                <button
                  type="button"
                  onClick={() => setShowCustomPairInput((s) => !s)}
                  className="text-[11px] text-[#38BDF8] hover:underline"
                >
                  + Add Pair
                </button>
              </div>
              {showCustomPairInput ? (
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={newCustomPair}
                    onChange={(e) => setNewCustomPair(e.target.value)}
                    placeholder="EURUSD"
                    className="flex-1 px-2.5 py-2 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs font-mono uppercase text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={handleAddPair}
                    className="px-2.5 py-2 rounded-lg bg-[#0EA5E9] text-[#090D16] text-xs font-semibold"
                  >
                    Add
                  </button>
                </div>
              ) : (
                <select
                  value={market}
                  onChange={(e) => setMarket(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs font-mono font-semibold text-slate-100"
                >
                  {allMarkets.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Session</label>
              <select
                value={session}
                onChange={(e) => setSession(e.target.value as TradingSession)}
                className="w-full px-3 py-2 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs text-slate-100"
              >
                {SESSIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Side</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setDirection('BUY')}
                  className={`py-2 rounded-lg border text-xs font-semibold transition-colors ${
                    direction === 'BUY'
                      ? 'border-emerald-500/60 bg-emerald-500/15 text-[#10B981]'
                      : 'border-[#1E293B] bg-[#090D16] text-slate-400'
                  }`}
                >
                  BUY
                </button>
                <button
                  type="button"
                  onClick={() => setDirection('SELL')}
                  className={`py-2 rounded-lg border text-xs font-semibold transition-colors ${
                    direction === 'SELL'
                      ? 'border-red-500/60 bg-red-500/15 text-[#EF4444]'
                      : 'border-[#1E293B] bg-[#090D16] text-slate-400'
                  }`}
                >
                  SELL
                </button>
              </div>
            </div>
          </div>

          {/* Pricing & Size */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Entry</label>
              <input
                type="number"
                step="any"
                value={entryPrice}
                onChange={(e) => setEntryPrice(e.target.value)}
                onBlur={handleAutoCalcRR}
                placeholder="0.00"
                className="w-full px-3 py-2 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs font-mono text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Stop Loss</label>
              <input
                type="number"
                step="any"
                value={stopLoss}
                onChange={(e) => setStopLoss(e.target.value)}
                onBlur={handleAutoCalcRR}
                placeholder="0.00"
                className="w-full px-3 py-2 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs font-mono text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Take Profit</label>
              <input
                type="number"
                step="any"
                value={takeProfit}
                onChange={(e) => setTakeProfit(e.target.value)}
                onBlur={handleAutoCalcRR}
                placeholder="0.00"
                className="w-full px-3 py-2 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs font-mono text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">R:R</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={plannedRR}
                onChange={(e) => setPlannedRR(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs font-mono text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Risk %</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={riskPercent}
                onChange={(e) => setRiskPercent(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs font-mono text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Lots</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={lotSize}
                onChange={(e) => setLotSize(e.target.value)}
                placeholder="1.0"
                className="w-full px-3 py-2 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs font-mono text-slate-100"
              />
            </div>
          </div>

          {/* Outcome, Net PnL & Playbook */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Outcome</label>
              <div className="grid grid-cols-3 gap-2">
                {(['WIN', 'LOSS', 'BE'] as TradeOutcome[]).map((o) => (
                  <button
                    key={o}
                    type="button"
                    onClick={() => setOutcome(o)}
                    className={`py-2 rounded-lg border text-xs font-semibold ${
                      outcome === o
                        ? o === 'WIN'
                          ? 'border-emerald-500/60 bg-emerald-500/15 text-[#10B981]'
                          : o === 'LOSS'
                          ? 'border-red-500/60 bg-red-500/15 text-[#EF4444]'
                          : 'border-[#0EA5E9]/60 bg-[#0EA5E9]/15 text-[#38BDF8]'
                        : 'border-[#1E293B] bg-[#090D16] text-slate-400'
                    }`}
                  >
                    {o}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Net PnL ($)</label>
              <input
                type="number"
                step="0.01"
                value={netPnl}
                onChange={(e) => setNetPnl(e.target.value)}
                placeholder="250.00 or -100.00"
                className="w-full px-3 py-2 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs font-mono text-slate-100"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">
                Playbook / Setup
              </label>
              <select
                value={playbookId}
                onChange={(e) => setPlaybookId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs text-slate-100"
              >
                <option value="">General</option>
                {playbooks.map((pb) => (
                  <option key={pb.id} value={pb.id}>
                    {pb.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Account</label>
              <input
                type="text"
                value={accountName}
                onChange={(e) => setAccountName(e.target.value)}
                placeholder="Main Account"
                className="w-full px-3 py-2 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs text-slate-100"
              />
            </div>
          </div>

          {/* Screenshot & Notes */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-[#1E293B]">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-medium text-slate-400">Chart Screenshot</label>
                {screenshotId && (
                  <button
                    type="button"
                    onClick={() => setScreenshotId(undefined)}
                    className="text-xs text-[#EF4444] hover:underline flex items-center gap-1"
                  >
                    <Trash2 size={11} />
                    <span>Remove</span>
                  </button>
                )}
              </div>
              {screenshotId ? (
                <StoredImage
                  imageId={screenshotId}
                  alt="Trade chart screenshot"
                  className="w-full h-32 object-cover rounded-lg"
                />
              ) : (
                <label className="h-32 rounded-lg border border-dashed border-[#1E293B] bg-[#090D16] flex flex-col items-center justify-center text-slate-400 hover:border-[#0EA5E9]/60 hover:text-[#38BDF8] cursor-pointer transition-colors">
                  <ImagePlus size={20} className="mb-1.5" />
                  <span className="text-xs">Upload Chart Screenshot</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleUploadScreenshot}
                  />
                </label>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">
                Trade Notes
              </label>
              <textarea
                rows={4}
                value={executionNotes}
                onChange={(e) => setExecutionNotes(e.target.value)}
                placeholder="Write entry reason, execution thoughts, or lessons..."
                className="w-full h-32 px-3 py-2.5 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-[#0EA5E9]"
              />
            </div>
          </div>

          {/* Submit */}
          <div className="pt-3 border-t border-[#1E293B] flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-[#1E293B] text-xs font-medium text-slate-300 hover:bg-[#090D16]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex items-center gap-1.5 px-5 py-2 rounded-lg bg-[#0EA5E9] hover:bg-[#38BDF8] text-[#090D16] text-xs font-semibold"
            >
              <Plus size={14} />
              <span>{editTrade ? 'Save Changes' : 'Save Trade'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
