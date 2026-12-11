import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Edit3,
  EyeOff,
  FileText,
  ImagePlus,
  Layers,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import { useTradingStore } from '../../context/TradingStoreContext.tsx';
import { computePlaybookStats } from '../../utils/gradingEngine.ts';
import { readFileAsDataUrl, saveStoredImage } from '../../utils/imageDb.ts';
import { StoredImage } from '../common/StoredImage.tsx';
import { TradeRecord } from '../../types/trading.ts';

interface PlaybooksViewProps {
  onLogMissedSetup: (playbookId: string) => void;
  onEditTrade: (trade: TradeRecord) => void;
}

type PlaybookSubTab = 'overview' | 'missed';

export const PlaybooksView: React.FC<PlaybooksViewProps> = ({
  onLogMissedSetup,
  onEditTrade,
}) => {
  const {
    playbooks,
    trades,
    addPlaybook,
    updatePlaybook,
    deletePlaybook,
    addCheatSheetCard,
    deleteCheatSheetCard,
    deleteTrade,
  } = useTradingStore();

  const [selectedPlaybookId, setSelectedPlaybookId] = useState<string | null>(
    () => playbooks[0]?.id || null
  );
  const [subTab, setSubTab] = useState<PlaybookSubTab>('overview');

  // Create Playbook form
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhaseTag, setNewPhaseTag] = useState('');
  const [newDescription, setNewDescription] = useState('');

  // Prose editor draft
  const selectedPlaybook = useMemo(
    () => playbooks.find((p) => p.id === selectedPlaybookId) || playbooks[0] || null,
    [playbooks, selectedPlaybookId]
  );

  const [markdownDraft, setMarkdownDraft] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  // Cheat Sheet Card form
  const [showCardForm, setShowCardForm] = useState(false);
  const [cardTitle, setCardTitle] = useState('');
  const [cardTrigger, setCardTrigger] = useState('');
  const [cardInvalidation, setCardInvalidation] = useState('');
  const [cardChecklistText, setCardChecklistText] = useState('');
  const [cardNotes, setCardNotes] = useState('');
  const [cardImageId, setCardImageId] = useState<string | undefined>(undefined);

  const activeMarkdown =
    markdownDraft !== null ? markdownDraft : selectedPlaybook?.contentMarkdown || '';

  const stats = useMemo(() => {
    if (!selectedPlaybook) return null;
    return computePlaybookStats(selectedPlaybook, trades);
  }, [selectedPlaybook, trades]);

  const missedSetupsForPlaybook = useMemo(() => {
    if (!selectedPlaybook) return [];
    return trades
      .filter((t) => t.playbookId === selectedPlaybook.id && t.outcome === 'MISSED')
      .slice()
      .sort((a, b) => b.dateTime.localeCompare(a.dateTime));
  }, [selectedPlaybook, trades]);

  const handleSelectPlaybook = (id: string) => {
    setSelectedPlaybookId(id);
    setMarkdownDraft(null);
    setShowCardForm(false);
  };

  const handleCreatePlaybook = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const created = addPlaybook(newName, newPhaseTag, newDescription);
    setSelectedPlaybookId(created.id);
    setMarkdownDraft(null);
    setNewName('');
    setNewPhaseTag('');
    setNewDescription('');
    setShowCreateForm(false);
  };

  const handleSaveProse = () => {
    if (!selectedPlaybook) return;
    updatePlaybook(selectedPlaybook.id, { contentMarkdown: activeMarkdown });
    setMarkdownDraft(null);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const handleUploadPlaybookDiagram = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!selectedPlaybook) return;
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const id = `pb_diag_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      await saveStoredImage(id, dataUrl);
      updatePlaybook(selectedPlaybook.id, {
        diagramImageIds: [...selectedPlaybook.diagramImageIds, id],
      });
    } catch (err) {
      console.error('Failed to store diagram:', err);
    } finally {
      e.target.value = '';
    }
  };

  const handleUploadCardImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const id = `card_img_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      await saveStoredImage(id, dataUrl);
      setCardImageId(id);
    } catch (err) {
      console.error('Failed to store cheat sheet image:', err);
    } finally {
      e.target.value = '';
    }
  };

  const handleCreateCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPlaybook || !cardTitle.trim()) return;
    const executionChecklist = cardChecklistText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    addCheatSheetCard(selectedPlaybook.id, {
      title: cardTitle.trim(),
      triggerCondition: cardTrigger.trim(),
      invalidationCondition: cardInvalidation.trim(),
      executionChecklist,
      notes: cardNotes.trim(),
      imageId: cardImageId,
    });

    setCardTitle('');
    setCardTrigger('');
    setCardInvalidation('');
    setCardChecklistText('');
    setCardNotes('');
    setCardImageId(undefined);
    setShowCardForm(false);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Rail: User-Authored ICC Playbooks */}
      <div className="lg:col-span-4 xl:col-span-3 space-y-4">
        <div className="rounded-xl border border-[#1E293B] bg-[#111827] p-4 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Layers size={16} className="text-[#38BDF8]" />
              <h2 className="text-sm font-semibold text-slate-100">Your ICC Playbooks</h2>
            </div>
            <button
              type="button"
              onClick={() => setShowCreateForm((s) => !s)}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0EA5E9] hover:bg-[#38BDF8] text-[#090D16] text-xs font-semibold"
            >
              <Plus size={13} />
              <span>New</span>
            </button>
          </div>

          {showCreateForm && (
            <form
              onSubmit={handleCreatePlaybook}
              className="p-3.5 rounded-lg border border-[#1E293B] bg-[#090D16] space-y-3"
            >
              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1">
                  Playbook Name
                </label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Enter your setup name..."
                  className="w-full px-2.5 py-1.5 rounded border border-[#1E293B] bg-[#111827] text-xs text-slate-100 focus:outline-none focus:border-[#0EA5E9]"
                  required
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1">
                  Phase / Context Tag
                </label>
                <input
                  type="text"
                  value={newPhaseTag}
                  onChange={(e) => setNewPhaseTag(e.target.value)}
                  placeholder="Custom phase label..."
                  className="w-full px-2.5 py-1.5 rounded border border-[#1E293B] bg-[#111827] text-xs text-slate-100 focus:outline-none focus:border-[#0EA5E9]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1">
                  Core Objective
                </label>
                <input
                  type="text"
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  placeholder="Short setup summary..."
                  className="w-full px-2.5 py-1.5 rounded border border-[#1E293B] bg-[#111827] text-xs text-slate-100 focus:outline-none focus:border-[#0EA5E9]"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateForm(false)}
                  className="px-2.5 py-1.5 rounded border border-[#1E293B] text-xs text-slate-400"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded bg-[#0EA5E9] text-[#090D16] text-xs font-semibold"
                >
                  Create
                </button>
              </div>
            </form>
          )}

          {playbooks.length === 0 ? (
            <div className="p-6 rounded-lg border border-dashed border-[#1E293B] bg-[#090D16] text-center space-y-2">
              <BookOpen size={22} className="mx-auto text-slate-600" />
              <div className="text-xs font-medium text-slate-300">Blank-Slate Playbook Vault</div>
              <p className="text-[11px] text-slate-500">
                Zero pre-baked setups. Author your own ICC models, cheat sheets, and missed setups here.
              </p>
            </div>
          ) : (
            <div className="space-y-1.5">
              {playbooks.map((pb) => {
                const pbStats = computePlaybookStats(pb, trades);
                const active = selectedPlaybook?.id === pb.id;
                return (
                  <div
                    key={pb.id}
                    onClick={() => handleSelectPlaybook(pb.id)}
                    className={`p-3 rounded-lg border cursor-pointer transition-colors ${
                      active
                        ? 'border-[#0EA5E9]/60 bg-[#090D16]'
                        : 'border-[#1E293B] bg-[#090D16]/40 hover:bg-[#090D16]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-100 truncate">
                          {pb.name}
                        </div>
                        {pb.phaseTag && (
                          <div className="text-[11px] font-mono text-[#38BDF8] mt-0.5 truncate">
                            {pb.phaseTag}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          deletePlaybook(pb.id);
                          if (selectedPlaybookId === pb.id) {
                            setSelectedPlaybookId(null);
                          }
                        }}
                        className="p-1 text-slate-500 hover:text-[#EF4444]"
                        title="Delete playbook"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                    <div className="mt-2 flex items-center justify-between text-[11px] font-mono text-slate-400">
                      <span>{pbStats.executedCount} exec · {pbStats.missedCount} missed</span>
                      <span
                        className={
                          pbStats.netPnl >= 0 ? 'text-[#10B981]' : 'text-[#EF4444]'
                        }
                      >
                        {pbStats.netPnl >= 0 ? '+' : '-'}${Math.abs(pbStats.netPnl).toFixed(0)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Main Playbook Workspace */}
      <div className="lg:col-span-8 xl:col-span-9 space-y-6">
        {!selectedPlaybook ? (
          <div className="rounded-xl border border-[#1E293B] bg-[#111827] py-20 px-6 text-center space-y-3">
            <BookOpen size={30} className="mx-auto text-slate-600" />
            <h2 className="text-base font-semibold text-slate-100">
              Author Your First ICC Playbook
            </h2>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              ICC BANDIT starts completely blank so 100% of your market concepts, execution triggers, invalidations, and visual diagrams belong strictly to you.
            </p>
            <button
              type="button"
              onClick={() => setShowCreateForm(true)}
              className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0EA5E9] hover:bg-[#38BDF8] text-[#090D16] text-xs font-semibold"
            >
              <Plus size={14} />
              <span>Create Playbook</span>
            </button>
          </div>
        ) : (
          <>
            {/* Playbook Header & Live Performance Bar */}
            <div className="rounded-xl border border-[#1E293B] bg-[#111827] p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-bold text-slate-100">{selectedPlaybook.name}</h2>
                    {selectedPlaybook.phaseTag && (
                      <>
                        <span className="text-slate-600" aria-hidden="true">·</span>
                        <span className="font-mono text-xs text-[#38BDF8]">
                          {selectedPlaybook.phaseTag}
                        </span>
                      </>
                    )}
                  </div>
                  {selectedPlaybook.description && (
                    <p className="text-xs text-slate-400 mt-1">{selectedPlaybook.description}</p>
                  )}
                </div>

                {/* Sub-Tab Toggle */}
                <div className="inline-flex rounded-lg border border-[#1E293B] bg-[#090D16] p-1">
                  <button
                    type="button"
                    onClick={() => setSubTab('overview')}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                      subTab === 'overview'
                        ? 'bg-[#111827] text-[#38BDF8]'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Overview &amp; Cheat Sheet
                  </button>
                  <button
                    type="button"
                    onClick={() => setSubTab('missed')}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                      subTab === 'missed'
                        ? 'bg-[#111827] text-[#38BDF8]'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Missed Setups ({missedSetupsForPlaybook.length})
                  </button>
                </div>
              </div>

              {/* Playbook Live Metrics */}
              {stats && (
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-4 pt-4 border-t border-[#1E293B] font-mono">
                  <div>
                    <div className="text-[11px] text-slate-500">Executed</div>
                    <div className="text-base font-bold text-slate-100 tabular-nums mt-0.5">
                      {stats.executedCount}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">Win Rate</div>
                    <div className="text-base font-bold text-slate-100 tabular-nums mt-0.5">
                      {stats.winRatePct.toFixed(1)}%
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">Net PnL</div>
                    <div
                      className={`text-base font-bold tabular-nums mt-0.5 ${
                        stats.netPnl >= 0 ? 'text-[#10B981]' : 'text-[#EF4444]'
                      }`}
                    >
                      {stats.netPnl >= 0 ? '+' : '-'}${Math.abs(stats.netPnl).toFixed(2)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">Profit Factor</div>
                    <div className="text-base font-bold text-[#38BDF8] tabular-nums mt-0.5">
                      {stats.profitFactor === Infinity ? '∞' : stats.profitFactor.toFixed(2)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">Plan → Real R</div>
                    <div className="text-base font-bold text-slate-100 tabular-nums mt-0.5">
                      {stats.avgPlannedRR.toFixed(2)} → {stats.avgRealizedRR.toFixed(2)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">Adherence</div>
                    <div
                      className={`text-base font-bold tabular-nums mt-0.5 ${
                        stats.adherencePct >= 85 ? 'text-[#10B981]' : 'text-[#EF4444]'
                      }`}
                    >
                      {stats.adherencePct.toFixed(1)}%
                    </div>
                  </div>
                </div>
              )}
            </div>

            {subTab === 'overview' ? (
              <div className="space-y-6">
                {/* Playbook Prose & Rules Definition */}
                <div className="rounded-xl border border-[#1E293B] bg-[#111827] p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <FileText size={16} className="text-[#38BDF8]" />
                      <h3 className="text-sm font-semibold text-slate-100">
                        Model Rules, Structure &amp; Execution Specification
                      </h3>
                    </div>
                    <div className="flex items-center gap-3">
                      {savedNotice && (
                        <span className="text-xs text-[#10B981] font-medium">Saved</span>
                      )}
                      <button
                        type="button"
                        onClick={handleSaveProse}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0EA5E9] hover:bg-[#38BDF8] text-[#090D16] text-xs font-semibold"
                      >
                        <Save size={13} />
                        <span>Save Notes</span>
                      </button>
                    </div>
                  </div>

                  <textarea
                    rows={8}
                    value={activeMarkdown}
                    onChange={(e) => setMarkdownDraft(e.target.value)}
                    placeholder="Write your exact market context, HTF bias criteria, POI selection rules, entry triggers, and management protocol..."
                    className="w-full px-4 py-3 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs leading-relaxed text-slate-100 placeholder-slate-500 focus:outline-none focus:border-[#0EA5E9]"
                  />

                  {/* Diagrams Upload */}
                  <div className="pt-2 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-slate-300">
                        Reference Setup Diagrams ({selectedPlaybook.diagramImageIds.length})
                      </span>
                      <label className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs text-slate-200 hover:border-[#0EA5E9]/60 cursor-pointer">
                        <ImagePlus size={13} className="text-[#38BDF8]" />
                        <span>Attach Diagram</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={handleUploadPlaybookDiagram}
                        />
                      </label>
                    </div>

                    {selectedPlaybook.diagramImageIds.length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        {selectedPlaybook.diagramImageIds.map((imgId) => (
                          <div key={imgId} className="relative">
                            <StoredImage
                              imageId={imgId}
                              alt="Playbook reference diagram"
                              className="w-full h-40 object-cover rounded-lg"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                updatePlaybook(selectedPlaybook.id, {
                                  diagramImageIds: selectedPlaybook.diagramImageIds.filter(
                                    (id) => id !== imgId
                                  ),
                                })
                              }
                              className="mt-1.5 text-[11px] text-[#EF4444] hover:underline flex items-center gap-1"
                            >
                              <Trash2 size={11} />
                              <span>Remove</span>
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Cheat Sheet Cards Builder */}
                <div className="rounded-xl border border-[#1E293B] bg-[#111827] p-6 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-100">
                        Playbook Cheat Sheet Cards ({selectedPlaybook.cheatSheetCards.length})
                      </h3>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Create scannable trigger, invalidation, and execution checklists for live session reference
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowCardForm((s) => !s)}
                      className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0EA5E9] hover:bg-[#38BDF8] text-[#090D16] text-xs font-semibold"
                    >
                      <Plus size={13} />
                      <span>Add Cheat Sheet Card</span>
                    </button>
                  </div>

                  {showCardForm && (
                    <form
                      onSubmit={handleCreateCard}
                      className="p-5 rounded-lg border border-[#1E293B] bg-[#090D16] space-y-4"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="sm:col-span-2">
                          <label className="block text-xs font-medium text-slate-400 mb-1">
                            Card Title
                          </label>
                          <input
                            type="text"
                            value={cardTitle}
                            onChange={(e) => setCardTitle(e.target.value)}
                            placeholder="Setup variation or scenario title..."
                            className="w-full px-3 py-2 rounded-lg border border-[#1E293B] bg-[#111827] text-xs text-slate-100"
                            required
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-[#10B981] mb-1">
                            Entry Trigger Condition
                          </label>
                          <input
                            type="text"
                            value={cardTrigger}
                            onChange={(e) => setCardTrigger(e.target.value)}
                            placeholder="Exact confirmation required..."
                            className="w-full px-3 py-2 rounded-lg border border-[#1E293B] bg-[#111827] text-xs text-slate-100"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-[#EF4444] mb-1">
                            Invalidation / No-Trade Condition
                          </label>
                          <input
                            type="text"
                            value={cardInvalidation}
                            onChange={(e) => setCardInvalidation(e.target.value)}
                            placeholder="When the idea is void..."
                            className="w-full px-3 py-2 rounded-lg border border-[#1E293B] bg-[#111827] text-xs text-slate-100"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-400 mb-1">
                            Checklist Items (one per line)
                          </label>
                          <textarea
                            rows={4}
                            value={cardChecklistText}
                            onChange={(e) => setCardChecklistText(e.target.value)}
                            placeholder="Line 1&#10;Line 2&#10;Line 3"
                            className="w-full px-3 py-2 rounded-lg border border-[#1E293B] bg-[#111827] text-xs text-slate-100"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-400 mb-1">
                            Notes &amp; Diagram
                          </label>
                          <textarea
                            rows={2}
                            value={cardNotes}
                            onChange={(e) => setCardNotes(e.target.value)}
                            placeholder="Additional execution notes..."
                            className="w-full px-3 py-2 rounded-lg border border-[#1E293B] bg-[#111827] text-xs text-slate-100 mb-2"
                          />
                          <label className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-dashed border-[#1E293B] text-xs text-slate-300 hover:border-[#0EA5E9] cursor-pointer">
                            <ImagePlus size={13} />
                            <span>{cardImageId ? 'Replace Diagram' : 'Attach Card Diagram'}</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={handleUploadCardImage}
                            />
                          </label>
                        </div>
                      </div>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setShowCardForm(false)}
                          className="px-3 py-1.5 rounded border border-[#1E293B] text-xs text-slate-400"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="px-4 py-1.5 rounded bg-[#0EA5E9] text-[#090D16] text-xs font-semibold"
                        >
                          Save Card
                        </button>
                      </div>
                    </form>
                  )}

                  {selectedPlaybook.cheatSheetCards.length === 0 ? (
                    <div className="p-8 rounded-lg border border-[#1E293B] bg-[#090D16] text-center text-xs text-slate-500">
                      No cheat sheet cards added to this playbook yet.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {selectedPlaybook.cheatSheetCards.map((card) => (
                        <div
                          key={card.id}
                          className="p-5 rounded-lg border border-[#1E293B] bg-[#090D16] space-y-3"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <h4 className="text-sm font-semibold text-slate-100">{card.title}</h4>
                            <button
                              type="button"
                              onClick={() => deleteCheatSheetCard(selectedPlaybook.id, card.id)}
                              className="p-1 text-slate-500 hover:text-[#EF4444]"
                              title="Delete card"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>

                          {card.triggerCondition && (
                            <div className="text-xs">
                              <span className="font-semibold text-[#10B981]">Trigger: </span>
                              <span className="text-slate-300">{card.triggerCondition}</span>
                            </div>
                          )}

                          {card.invalidationCondition && (
                            <div className="text-xs">
                              <span className="font-semibold text-[#EF4444]">Invalidation: </span>
                              <span className="text-slate-300">{card.invalidationCondition}</span>
                            </div>
                          )}

                          {card.executionChecklist.length > 0 && (
                            <ul className="space-y-1 pt-1">
                              {card.executionChecklist.map((line, i) => (
                                <li
                                  key={i}
                                  className="flex items-start gap-2 text-xs text-slate-300"
                                >
                                  <CheckCircle2
                                    size={12}
                                    className="text-[#38BDF8] mt-0.5 shrink-0"
                                  />
                                  <span>{line}</span>
                                </li>
                              ))}
                            </ul>
                          )}

                          {card.notes && (
                            <p className="text-xs text-slate-400 pt-1">{card.notes}</p>
                          )}

                          {card.imageId && (
                            <StoredImage
                              imageId={card.imageId}
                              alt={card.title}
                              className="w-full h-36 object-cover rounded-lg"
                            />
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              /* Dedicated Missed Setups Tab */
              <div className="rounded-xl border border-[#1E293B] bg-[#111827] p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-100">
                      Missed Setups — {selectedPlaybook.name}
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      A-grade setups you saw or hesitated on. Missed setups are isolated cleanly from real account P&amp;L and ML executed trade exports.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onLogMissedSetup(selectedPlaybook.id)}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0EA5E9] hover:bg-[#38BDF8] text-[#090D16] text-xs font-semibold"
                  >
                    <Plus size={14} />
                    <span>Log Missed Setup</span>
                  </button>
                </div>

                {missedSetupsForPlaybook.length === 0 ? (
                  <div className="py-14 px-6 rounded-lg border border-dashed border-[#1E293B] bg-[#090D16] text-center space-y-2">
                    <EyeOff size={24} className="mx-auto text-slate-600" />
                    <div className="text-xs font-semibold text-slate-300">
                      No Missed Setups Logged for This Playbook
                    </div>
                    <p className="text-xs text-slate-500 max-w-md mx-auto">
                      Capture valid setups you skipped or missed so you can audit hesitation patterns without distorting your actual financial metrics.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {missedSetupsForPlaybook.map((t) => (
                      <div
                        key={t.id}
                        className="p-5 rounded-lg border border-[#1E293B] bg-[#090D16] space-y-4"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-2 font-mono text-sm">
                              <span className="font-bold text-slate-100">
                                {t.market} {t.direction}
                              </span>
                              <span className="text-slate-600" aria-hidden="true">·</span>
                              <span className="text-xs text-amber-400 font-semibold">
                                MISSED SETUP
                              </span>
                              <span className="text-slate-600" aria-hidden="true">·</span>
                              <span className="text-xs text-slate-400">
                                {t.dateTime.replace('T', ' ')}
                              </span>
                            </div>
                            <div className="mt-1 text-xs font-mono text-slate-400">
                              {t.session} · Planned {t.plannedRR.toFixed(2)}R · Checklist{' '}
                              {t.audit.weightedScorePct.toFixed(1)}% ({t.audit.passedRulesCount}/
                              {t.audit.totalRulesCount})
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onEditTrade(t)}
                              className="p-1.5 rounded border border-[#1E293B] text-slate-400 hover:text-[#38BDF8]"
                              title="Edit missed setup"
                            >
                              <Edit3 size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteTrade(t.id)}
                              className="p-1.5 rounded border border-[#1E293B] text-slate-400 hover:text-[#EF4444]"
                              title="Delete missed setup"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>

                        {t.executionNotes && (
                          <p className="text-xs leading-relaxed text-slate-300 whitespace-pre-wrap">
                            {t.executionNotes}
                          </p>
                        )}

                        {(t.beforeScreenshotId || t.afterScreenshotId) && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            {t.beforeScreenshotId && (
                              <div>
                                <div className="text-[11px] font-mono text-slate-500 mb-1">
                                  Before Chart
                                </div>
                                <StoredImage
                                  imageId={t.beforeScreenshotId}
                                  alt="Before chart"
                                  className="w-full h-40 object-cover rounded-lg"
                                />
                              </div>
                            )}
                            {t.afterScreenshotId && (
                              <div>
                                <div className="text-[11px] font-mono text-slate-500 mb-1">
                                  After Outcome Chart
                                </div>
                                <StoredImage
                                  imageId={t.afterScreenshotId}
                                  alt="After chart"
                                  className="w-full h-40 object-cover rounded-lg"
                                />
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
