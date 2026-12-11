import React, { useMemo, useState } from 'react';
import {
  BookOpen,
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

export const PlaybooksView: React.FC = () => {
  const { playbooks, trades, addPlaybook, updatePlaybook, deletePlaybook } =
    useTradingStore();

  const [selectedPlaybookId, setSelectedPlaybookId] = useState<string | null>(
    () => playbooks[0]?.id || null
  );
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDescription, setNewDescription] = useState('');

  const selectedPlaybook = useMemo(
    () => playbooks.find((p) => p.id === selectedPlaybookId) || playbooks[0] || null,
    [playbooks, selectedPlaybookId]
  );

  const [markdownDraft, setMarkdownDraft] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const activeMarkdown =
    markdownDraft !== null ? markdownDraft : selectedPlaybook?.contentMarkdown || '';

  const stats = useMemo(() => {
    if (!selectedPlaybook) return null;
    return computePlaybookStats(selectedPlaybook, trades);
  }, [selectedPlaybook, trades]);

  const handleSelectPlaybook = (id: string) => {
    setSelectedPlaybookId(id);
    setMarkdownDraft(null);
  };

  const handleCreatePlaybook = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const created = addPlaybook(newName, '', newDescription);
    setSelectedPlaybookId(created.id);
    setMarkdownDraft(null);
    setNewName('');
    setNewDescription('');
    setShowCreateForm(false);
  };

  const handleSaveNotes = () => {
    if (!selectedPlaybook) return;
    updatePlaybook(selectedPlaybook.id, { contentMarkdown: activeMarkdown });
    setMarkdownDraft(null);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const handleUploadDiagram = async (e: React.ChangeEvent<HTMLInputElement>) => {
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

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Rail: Playbooks List */}
      <div className="lg:col-span-4 xl:col-span-3">
        <div className="rounded-xl border border-[#1E293B] bg-[#111827] p-4 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Layers size={16} className="text-[#38BDF8]" />
              <h2 className="text-sm font-semibold text-slate-100">Your Playbooks</h2>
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
                  placeholder="Enter setup name..."
                  className="w-full px-2.5 py-1.5 rounded border border-[#1E293B] bg-[#111827] text-xs text-slate-100 focus:outline-none focus:border-[#0EA5E9]"
                  required
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1">
                  Summary (Optional)
                </label>
                <input
                  type="text"
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  placeholder="Short description..."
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
              <div className="text-xs font-medium text-slate-300">No Playbooks Yet</div>
              <p className="text-[11px] text-slate-500">
                Create your own blank-slate ICC setups, rules, and chart examples here.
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
                      <div className="text-xs font-semibold text-slate-100 truncate">
                        {pb.name}
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          deletePlaybook(pb.id);
                          if (selectedPlaybookId === pb.id) setSelectedPlaybookId(null);
                        }}
                        className="p-1 text-slate-500 hover:text-[#EF4444]"
                        title="Delete playbook"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-[11px] font-mono text-slate-400">
                      <span>{pbStats.executedCount} trades</span>
                      <span
                        className={pbStats.netPnl >= 0 ? 'text-[#10B981]' : 'text-[#EF4444]'}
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

      {/* Main Playbook Notebook */}
      <div className="lg:col-span-8 xl:col-span-9">
        {!selectedPlaybook ? (
          <div className="rounded-xl border border-[#1E293B] bg-[#111827] py-20 px-6 text-center space-y-3">
            <BookOpen size={30} className="mx-auto text-slate-600" />
            <h2 className="text-base font-semibold text-slate-100">Create Your First Playbook</h2>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              Keep your own ICC setups, entry rules, and chart screenshots organized in one simple offline notebook.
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
          <div className="rounded-xl border border-[#1E293B] bg-[#111827] p-6 space-y-6">
            {/* Header & Stats */}
            <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#1E293B]">
              <div>
                <h2 className="text-lg font-bold text-slate-100">{selectedPlaybook.name}</h2>
                {selectedPlaybook.description && (
                  <p className="text-xs text-slate-400 mt-1">{selectedPlaybook.description}</p>
                )}
              </div>

              {stats && (
                <div className="flex items-center gap-6 font-mono text-xs">
                  <div>
                    <div className="text-slate-500">Trades</div>
                    <div className="text-base font-bold text-slate-100 tabular-nums">
                      {stats.executedCount}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Win Rate</div>
                    <div className="text-base font-bold text-[#38BDF8] tabular-nums">
                      {stats.winRatePct.toFixed(1)}%
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Net PnL</div>
                    <div
                      className={`text-base font-bold tabular-nums ${
                        stats.netPnl >= 0 ? 'text-[#10B981]' : 'text-[#EF4444]'
                      }`}
                    >
                      {stats.netPnl >= 0 ? '+' : '-'}${Math.abs(stats.netPnl).toFixed(2)}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Setup Notes */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <FileText size={15} className="text-[#38BDF8]" />
                  <h3 className="text-sm font-semibold text-slate-100">Setup Rules &amp; Notes</h3>
                </div>
                <div className="flex items-center gap-3">
                  {savedNotice && <span className="text-xs text-[#10B981] font-medium">Saved</span>}
                  <button
                    type="button"
                    onClick={handleSaveNotes}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0EA5E9] hover:bg-[#38BDF8] text-[#090D16] text-xs font-semibold"
                  >
                    <Save size={13} />
                    <span>Save Notes</span>
                  </button>
                </div>
              </div>

              <textarea
                rows={10}
                value={activeMarkdown}
                onChange={(e) => setMarkdownDraft(e.target.value)}
                placeholder="Write your setup criteria, entry triggers, stop placement, and notes..."
                className="w-full px-4 py-3 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs leading-relaxed text-slate-100 placeholder-slate-500 focus:outline-none focus:border-[#0EA5E9]"
              />
            </div>

            {/* Chart Diagrams */}
            <div className="pt-4 border-t border-[#1E293B] space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-300">
                  Reference Chart Examples ({selectedPlaybook.diagramImageIds.length})
                </span>
                <label className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#1E293B] bg-[#090D16] text-xs text-slate-200 hover:border-[#0EA5E9]/60 cursor-pointer">
                  <ImagePlus size={13} className="text-[#38BDF8]" />
                  <span>Attach Chart</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleUploadDiagram}
                  />
                </label>
              </div>

              {selectedPlaybook.diagramImageIds.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {selectedPlaybook.diagramImageIds.map((imgId) => (
                    <div key={imgId}>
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
        )}
      </div>
    </div>
  );
};
