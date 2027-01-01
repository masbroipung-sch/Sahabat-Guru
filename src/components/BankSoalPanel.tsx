import {
  CheckSquare,
  Edit3,
  FileUp,
  Plus,
  Search,
  Send,
  Square,
  Trash2,
  Wand2,
  X,
} from './icons/SolarIconFamily';
import { useEffect, useMemo, useState } from 'react';
import {
  deleteQuestionBankItem,
  saveBatchQuestionBankItems,
  saveQuestionBankItem,
  seedStarterQuestionBank,
  subscribeQuestionBank,
} from '../services/questionBankService';
import { ClassRoom, SubjectMaster } from '../types';
import {
  ExamQuestionDraft,
  QuestionBankItem,
  QuestionDifficulty,
} from '../types/exam';
import { ImportedQuestionItem, PdfQuestionImportModal } from './PdfQuestionImportModal';
import { saveTpCatalog, summarizeTpForExam } from '../utils/tpCatalogStorage';

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

interface BankSoalPanelProps {
  teacherUid: string;
  classes: ClassRoom[];
  subjects: SubjectMaster[];
  defaultClass: string;
  defaultSubject: string;
  onUseSelectedForExam: (
    questions: ExamQuestionDraft[],
    meta: { className: string; subject: string; tpLabel: string }
  ) => void;
}

export function BankSoalPanel({
  teacherUid,
  classes,
  subjects,
  defaultClass,
  defaultSubject,
  onUseSelectedForExam,
}: BankSoalPanelProps) {
  const [items, setItems] = useState<QuestionBankItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [filterSubject, setFilterSubject] = useState<string>('ALL');
  const [filterClass, setFilterClass] = useState<string>('ALL');
  const [filterDiff, setFilterDiff] = useState<'ALL' | QuestionDifficulty>('ALL');

  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const [modalOpen, setModalOpen] = useState(false);
  const [pdfModalOpen, setPdfModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<QuestionBankItem | null>(null);
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const [formSubject, setFormSubject] = useState(defaultSubject);
  const [formClass, setFormClass] = useState(defaultClass);
  const [formTp, setFormTp] = useState('TP 1');
  const [formDiff, setFormDiff] = useState<QuestionDifficulty>('Sedang');
  const [formPoints, setFormPoints] = useState(10);
  const [formPrompt, setFormPrompt] = useState('');
  const [formOptions, setFormOptions] = useState<[string, string, string, string]>(['', '', '', '']);
  const [formCorrect, setFormCorrect] = useState(0);

  useEffect(() => {
    setLoading(true);
    const unsub = subscribeQuestionBank(
      teacherUid,
      (list) => {
        setItems(list);
        setLoading(false);
        setErrorMsg(null);
      },
      (err) => {
        setErrorMsg(`Gagal memuat bank soal: ${err.message}`);
        setLoading(false);
      }
    );
    return unsub;
  }, [teacherUid]);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (filterSubject !== 'ALL' && item.subject !== filterSubject) return false;
      if (filterClass !== 'ALL' && item.className !== filterClass) return false;
      if (filterDiff !== 'ALL' && item.difficulty !== filterDiff) return false;
      if (q) {
        const hay = `${item.prompt} ${item.tpLabel} ${item.subject} ${item.options.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, searchQuery, filterSubject, filterClass, filterDiff]);

  const diffCounts = useMemo(() => {
    const res = { Mudah: 0, Sedang: 0, Sukar: 0 };
    items.forEach((i) => {
      res[i.difficulty] += 1;
    });
    return res;
  }, [items]);

  const openCreateModal = () => {
    setEditingItem(null);
    setFormSubject(filterSubject !== 'ALL' ? filterSubject : defaultSubject);
    setFormClass(filterClass !== 'ALL' ? filterClass : defaultClass);
    setFormTp('TP 1');
    setFormDiff('Sedang');
    setFormPoints(10);
    setFormPrompt('');
    setFormOptions(['', '', '', '']);
    setFormCorrect(0);
    setModalOpen(true);
  };

  const openEditModal = (item: QuestionBankItem) => {
    setEditingItem(item);
    setFormSubject(item.subject);
    setFormClass(item.className);
    setFormTp(item.tpLabel);
    setFormDiff(item.difficulty);
    setFormPoints(item.points ?? 10);
    setFormPrompt(item.prompt);
    setFormOptions([...item.options] as [string, string, string, string]);
    setFormCorrect(item.correctIndex);
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (formPrompt.trim().length < 3) {
      setErrorMsg('Tuliskan teks pertanyaan minimal 3 karakter.');
      return;
    }
    if (formOptions.some((o) => !o.trim())) {
      setErrorMsg('Lengkapi keempat pilihan jawaban (A–D).');
      return;
    }
    setSaving(true);
    setErrorMsg(null);
    try {
      await saveQuestionBankItem({
        teacherUid,
        existingItemId: editingItem?.itemId,
        subject: formSubject,
        className: formClass,
        tpLabel: formTp,
        difficulty: formDiff,
        prompt: formPrompt,
        options: formOptions,
        correctIndex: formCorrect,
        points: formPoints,
      });
      setModalOpen(false);
      flashNotice(editingItem ? 'Soal diperbarui di Bank Soal.' : 'Soal baru tersimpan ke Bank Soal Cloud.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan soal.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: QuestionBankItem) => {
    try {
      await deleteQuestionBankItem(item.itemId);
      setSelectedIds((prev) => prev.filter((id) => id !== item.itemId));
      flashNotice('Soal dihapus dari Bank Soal.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghapus soal.');
    }
  };

  const handleSeed = async () => {
    setSeeding(true);
    setErrorMsg(null);
    try {
      const targetSub = filterSubject !== 'ALL' ? filterSubject : defaultSubject;
      const targetCls = filterClass !== 'ALL' ? filterClass : defaultClass;
      const count = await seedStarterQuestionBank(teacherUid, targetSub, targetCls);
      flashNotice(`${count} contoh soal berhasil ditambahkan ke Bank Soal.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat contoh soal.');
    } finally {
      setSeeding(false);
    }
  };

  const toggleSelect = (itemId: string) => {
    setSelectedIds((prev) =>
      prev.includes(itemId) ? prev.filter((id) => id !== itemId) : [...prev, itemId]
    );
  };

  const toggleSelectAllFiltered = () => {
    const filteredIds = filteredItems.map((i) => i.itemId);
    const allSelected = filteredIds.length > 0 && filteredIds.every((id) => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds((prev) => prev.filter((id) => !filteredIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...filteredIds])));
    }
  };

  const handleSendSelectedToExam = () => {
    const picked = items.filter((i) => selectedIds.includes(i.itemId));
    if (picked.length === 0) return;
    const drafts: ExamQuestionDraft[] = picked.map((p, idx) => ({
      id: `bank-${p.itemId.slice(-8)}-${idx}`,
      prompt: p.prompt,
      options: [...p.options] as [string, string, string, string],
      correctIndex: p.correctIndex,
      points: p.points ?? 10,
    }));
    const first = picked[0];
    onUseSelectedForExam(drafts, {
      className: first.className,
      subject: first.subject,
      tpLabel: first.tpLabel || 'TP 1',
    });
  };

  const handleConfirmPdfToBank = async (
    imported: ImportedQuestionItem[],
    meta: { className: string; subject: string; tpCatalog?: string[] }
  ) => {
    if (meta.tpCatalog && meta.tpCatalog.length > 0) {
      saveTpCatalog(meta.className, meta.subject, meta.tpCatalog);
    }
    const count = await saveBatchQuestionBankItems({
      teacherUid,
      subject: meta.subject,
      className: meta.className,
      items: imported,
    });
    flashNotice(`${count} soal dari PDF tersimpan ke Bank Soal Cloud.`);
  };

  const handleConfirmPdfToExam = async (
    imported: ImportedQuestionItem[],
    meta: { className: string; subject: string; tpCatalog?: string[] }
  ) => {
    if (meta.tpCatalog && meta.tpCatalog.length > 0) {
      saveTpCatalog(meta.className, meta.subject, meta.tpCatalog);
    }
    const drafts: ExamQuestionDraft[] = imported.map((q, idx) => ({
      id: `pdf-${Date.now()}-${idx}`,
      prompt: q.prompt,
      options: [...q.options] as [string, string, string, string],
      correctIndex: q.correctIndex,
      points: q.points,
    }));
    onUseSelectedForExam(drafts, {
      className: meta.className,
      subject: meta.subject,
      tpLabel: summarizeTpForExam(imported),
    });
  };

  return (
    <div className="space-y-4">
      {/* Compact Header & Controls */}
      <section className="sg-glass-card rounded-[18px] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[16px] font-bold tracking-[-0.015em] text-[#1B2B31] dark:text-[#EAF2F4]">
              Bank Soal Pilihan Ganda
            </h2>
            <p className="mt-0.5 text-[12px] text-[#587078] dark:text-[#98AEB6] tabular-nums">
              {items.length} soal tersimpan · Mudah {diffCounts.Mudah} · Sedang {diffCounts.Sedang} · Sukar {diffCounts.Sukar}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {items.length === 0 && (
              <button
                type="button"
                disabled={seeding}
                onClick={() => void handleSeed()}
                className="sg-btn-soft inline-flex h-9 items-center gap-1.5 px-3.5 text-[12px] font-semibold whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                <Wand2 className="h-3.5 w-3.5" />
                <span>{seeding ? 'Memuat...' : 'Muat 5 Contoh Soal'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setPdfModalOpen(true)}
              className="sg-btn-import inline-flex h-9 items-center gap-1.5 px-3.5 text-[12px] font-semibold whitespace-nowrap shrink-0"
            >
              <FileUp className="h-3.5 w-3.5" strokeWidth={1.85} />
              <span>Impor PDF / Kartu Soal</span>
            </button>
            <button
              type="button"
              onClick={openCreateModal}
              className="sg-glass-teal inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-[12px] font-semibold text-white whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={2} />
              <span>Tambah Soal</span>
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="grid gap-2.5 sm:grid-cols-4">
          <div className="relative sm:col-span-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6D858E]"
              strokeWidth={1.9}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari soal atau TP..."
              className="sg-input h-9 w-full rounded-[10px] pl-8 pr-3 text-[12.5px]"
            />
          </div>
          <select
            value={filterSubject}
            onChange={(e) => setFilterSubject(e.target.value)}
            className="sg-input h-9 rounded-[10px] px-2.5 text-[12.5px]"
          >
            <option value="ALL">Semua Mapel</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.name}>
                {s.name}
              </option>
            ))}
          </select>
          <select
            value={filterClass}
            onChange={(e) => setFilterClass(e.target.value)}
            className="sg-input h-9 rounded-[10px] px-2.5 text-[12.5px]"
          >
            <option value="ALL">Semua Kelas</option>
            {classes.map((c) => (
              <option key={c.id} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            value={filterDiff}
            onChange={(e) => setFilterDiff(e.target.value as 'ALL' | QuestionDifficulty)}
            className="sg-input h-9 rounded-[10px] px-2.5 text-[12.5px]"
          >
            <option value="ALL">Semua Kesulitan</option>
            <option value="Mudah">Mudah</option>
            <option value="Sedang">Sedang</option>
            <option value="Sukar">Sukar</option>
          </select>
        </div>

        {/* Sticky Selection Action Strip */}
        {selectedIds.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] bg-[var(--acc)]/10 px-3.5 py-2.5 text-[12.5px] dark:bg-[var(--acc-dark)]/16">
            <span className="font-semibold text-[#0B5962] dark:text-[#8DE2EB] tabular-nums">
              {selectedIds.length} soal dipilih untuk sesi CBT baru
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="text-[12px] font-medium text-[#587078] hover:underline dark:text-[#98AEB6]"
              >
                Batal pilih
              </button>
              <button
                type="button"
                onClick={handleSendSelectedToExam}
                className="sg-glass-teal inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-[12px] font-semibold text-white whitespace-nowrap shrink-0"
              >
                <Send className="h-3.5 w-3.5" strokeWidth={1.85} />
                <span>Pakai di Ujian CBT</span>
              </button>
            </div>
          </div>
        )}

        {notice && (
          <div className="rounded-[10px] bg-emerald-500/12 px-3.5 py-2 text-[12px] font-medium text-emerald-800 dark:bg-emerald-400/18 dark:text-emerald-200">
            {notice}
          </div>
        )}
        {errorMsg && (
          <div className="rounded-[10px] bg-rose-500/12 px-3.5 py-2 text-[12px] font-medium text-rose-700 dark:bg-rose-500/20 dark:text-rose-200">
            {errorMsg}
          </div>
        )}
      </section>

      {/* Question List Table */}
      <section className="sg-glass overflow-hidden rounded-[18px]">
        <div className="flex items-center justify-between border-b border-[var(--acc)]/10 px-4 py-2.5 text-[12px] text-[#587078] dark:border-white/10 dark:text-[#98AEB6]">
          <button
            type="button"
            onClick={toggleSelectAllFiltered}
            className="inline-flex items-center gap-2 font-semibold text-[#1B2B31] hover:text-[var(--acc)] dark:text-[#EAF2F4] dark:hover:text-[var(--acc-ink-dark)]"
          >
            {filteredItems.length > 0 && filteredItems.every((i) => selectedIds.includes(i.itemId)) ? (
              <CheckSquare className="h-4 w-4 text-[var(--acc)] dark:text-[var(--acc-ink-dark)]" strokeWidth={1.85} />
            ) : (
              <Square className="h-4 w-4" strokeWidth={1.85} />
            )}
            <span>Pilih semua ({filteredItems.length})</span>
          </button>
          <span>Kunci jawaban tersimpan privat di akun guru</span>
        </div>

        {loading ? (
          <div className="px-6 py-10 text-center text-[13px] text-[#587078] dark:text-[#98AEB6]">
            Memuat bank soal dari Cloud...
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="px-6 py-12 text-center space-y-3">
            <p className="text-[13.5px] font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
              {items.length === 0 ? 'Bank Soal masih kosong' : 'Tidak ada soal yang cocok dengan filter'}
            </p>
            <p className="mx-auto max-w-md text-[12.5px] text-[#587078] dark:text-[#98AEB6]">
              Tambahkan butir soal sekali lalu gunakan berulang kali untuk Sumatif Harian maupun Sumatif Akhir Semester.
            </p>
            {items.length === 0 && (
              <div className="flex flex-wrap justify-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={seeding}
                  onClick={() => void handleSeed()}
                  className="sg-btn-soft h-9 px-4 text-[12.5px] font-semibold"
                >
                  {seeding ? 'Memuat...' : 'Muat 5 Contoh Soal'}
                </button>
                <button
                  type="button"
                  onClick={openCreateModal}
                  className="sg-glass-teal h-9 rounded-full px-4 text-[12.5px] font-semibold text-white"
                >
                  + Tulis Soal Pertama
                </button>
              </div>
            )}
          </div>
        ) : (
          <ul className="divide-y divide-[var(--acc)]/10 dark:divide-white/10">
            {filteredItems.map((item, idx) => {
              const checked = selectedIds.includes(item.itemId);
              const diffClass =
                item.difficulty === 'Mudah'
                  ? 'text-emerald-700 dark:text-emerald-300'
                  : item.difficulty === 'Sukar'
                    ? 'text-rose-700 dark:text-rose-300'
                    : 'text-sky-700 dark:text-sky-300';

              return (
                <li
                  key={item.itemId}
                  className={`flex items-start gap-3 px-4 py-3.5 transition-colors ${
                    checked
                      ? 'bg-[var(--acc)]/[0.06] dark:bg-[var(--acc-dark)]/[0.1]'
                      : 'hover:bg-slate-50/70 dark:hover:bg-white/[0.02]'
                  }`}
                >
                  <button
                    type="button"
                    aria-label={`Pilih soal ${idx + 1}`}
                    onClick={() => toggleSelect(item.itemId)}
                    className="mt-0.5 shrink-0 text-[#587078] hover:text-[var(--acc)] dark:text-[#98AEB6]"
                  >
                    {checked ? (
                      <CheckSquare className="h-[18px] w-[18px] text-[var(--acc)] dark:text-[var(--acc-ink-dark)]" strokeWidth={1.9} />
                    ) : (
                      <Square className="h-[18px] w-[18px]" strokeWidth={1.85} />
                    )}
                  </button>

                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px] text-[#587078] dark:text-[#98AEB6]">
                      <span className="font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">{item.subject}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.className}</span>
                      {item.tpLabel && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{item.tpLabel}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className={`font-semibold ${diffClass}`}>{item.difficulty}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono font-bold text-[#0B5962] dark:text-[#7CE0EA] tabular-nums">
                        {item.points ?? 10} poin
                      </span>
                    </div>

                    <p className="text-[13.5px] font-semibold leading-snug text-[#1B2B31] dark:text-[#EAF2F4]">
                      {item.prompt}
                    </p>

                    <div className="grid gap-1.5 sm:grid-cols-2">
                      {item.options.map((opt, oIdx) => {
                        const isKey = oIdx === item.correctIndex;
                        return (
                          <div
                            key={oIdx}
                            className={`flex items-center gap-2 rounded-lg px-2.5 py-1 text-[12px] ${
                              isKey
                                ? 'bg-emerald-500/12 font-semibold text-emerald-800 dark:bg-emerald-400/16 dark:text-emerald-200'
                                : 'text-[#4B636B] dark:text-[#A4B9C1]'
                            }`}
                          >
                            <span className="font-mono font-bold">{OPTION_LETTERS[oIdx]}.</span>
                            <span className="truncate">{opt}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditModal(item)}
                      aria-label="Edit soal"
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-[#587078] transition-colors hover:bg-slate-200/70 hover:text-[var(--acc)] dark:text-[#98AEB6] dark:hover:bg-white/10 dark:hover:text-[var(--acc-ink-dark)]"
                    >
                      <Edit3 className="h-3.5 w-3.5" strokeWidth={1.85} />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(item)}
                      aria-label="Hapus soal"
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-[#587078] transition-colors hover:bg-rose-500/15 hover:text-rose-700 dark:text-[#98AEB6] dark:hover:text-rose-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={1.85} />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Add/Edit Question Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-5">
          <div
            className="sg-modal-backdrop absolute inset-0"
            onClick={() => !saving && setModalOpen(false)}
          />
          <div className="sg-glass-modal relative z-10 flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-[22px]">
            <div className="flex items-center justify-between border-b border-[var(--acc)]/12 px-5 py-4 dark:border-white/10">
              <h3 className="text-[15.5px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                {editingItem ? 'Edit Butir Soal' : 'Tambah Soal ke Bank Soal'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-[#587078] dark:border-white/12 dark:bg-white/10 dark:text-[#EAF2F4]"
              >
                <X className="h-4 w-4" strokeWidth={1.85} />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1">
                  <label className="text-[12px] font-semibold">Mata Pelajaran</label>
                  <select
                    value={formSubject}
                    onChange={(e) => setFormSubject(e.target.value)}
                    className="sg-input h-9 w-full rounded-[10px] px-2.5 text-[12.5px]"
                  >
                    {subjects.map((s) => (
                      <option key={s.id} value={s.name}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[12px] font-semibold">Kelas</label>
                  <select
                    value={formClass}
                    onChange={(e) => setFormClass(e.target.value)}
                    className="sg-input h-9 w-full rounded-[10px] px-2.5 text-[12.5px]"
                  >
                    {classes.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[12px] font-semibold">Tingkat Kesulitan</label>
                  <select
                    value={formDiff}
                    onChange={(e) => setFormDiff(e.target.value as QuestionDifficulty)}
                    className="sg-input h-9 w-full rounded-[10px] px-2.5 text-[12.5px]"
                  >
                    <option value="Mudah">Mudah</option>
                    <option value="Sedang">Sedang</option>
                    <option value="Sukar">Sukar</option>
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-4">
                <div className="space-y-1 sm:col-span-3">
                  <label className="text-[12px] font-semibold">Label Tujuan Pembelajaran (TP)</label>
                  <input
                    type="text"
                    value={formTp}
                    onChange={(e) => setFormTp(e.target.value)}
                    placeholder="Contoh: TP 1 - Pecahan Senilai"
                    className="sg-input h-9 w-full rounded-[10px] px-3 text-[12.5px]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[12px] font-semibold">Bobot Poin</label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={formPoints}
                    onChange={(e) =>
                      setFormPoints(Math.max(1, Math.min(100, Number(e.target.value) || 10)))
                    }
                    className="sg-input h-9 w-full rounded-[10px] px-3 font-mono text-[12.5px] font-bold"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[12px] font-semibold">Pertanyaan</label>
                <textarea
                  rows={3}
                  value={formPrompt}
                  onChange={(e) => setFormPrompt(e.target.value)}
                  placeholder="Tuliskan soal pilihan ganda di sini..."
                  className="sg-input w-full rounded-[10px] px-3 py-2 text-[13px]"
                />
              </div>

              <div className="space-y-2">
                <label className="text-[12px] font-semibold">
                  Pilihan Jawaban (pilih tombol hijau untuk kunci benar)
                </label>
                <div className="grid gap-2 sm:grid-cols-2">
                  {formOptions.map((opt, idx) => (
                    <label
                      key={idx}
                      className={`flex items-center gap-2 rounded-[10px] border px-3 py-2 ${
                        formCorrect === idx
                          ? 'border-emerald-500 bg-emerald-50 dark:border-emerald-400/60 dark:bg-emerald-500/14'
                          : 'border-slate-200 bg-white dark:border-white/10 dark:bg-white/[0.04]'
                      }`}
                    >
                      <input
                        type="radio"
                        name="bank-key"
                        checked={formCorrect === idx}
                        onChange={() => setFormCorrect(idx)}
                        className="accent-emerald-600"
                      />
                      <span className="font-mono text-[12px] font-bold">{OPTION_LETTERS[idx]}</span>
                      <input
                        type="text"
                        value={opt}
                        onChange={(e) => {
                          const next = [...formOptions] as [string, string, string, string];
                          next[idx] = e.target.value;
                          setFormOptions(next);
                        }}
                        placeholder={`Opsi ${OPTION_LETTERS[idx]}`}
                        className="sg-bare-input h-7 flex-1 bg-transparent text-[12.5px]"
                      />
                    </label>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-[var(--acc)]/12 px-5 py-3.5 dark:border-white/10">
              <button
                type="button"
                disabled={saving}
                onClick={() => setModalOpen(false)}
                className="sg-btn-secondary h-9 px-4 text-[12.5px] font-semibold"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSave()}
                className="sg-glass-teal h-9 rounded-full px-5 text-[12.5px] font-semibold text-white disabled:opacity-50"
              >
                {saving ? 'Menyimpan...' : 'Simpan Soal'}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* PDF Import Editor Modal */}
      <PdfQuestionImportModal
        open={pdfModalOpen}
        onClose={() => setPdfModalOpen(false)}
        classes={classes}
        subjects={subjects}
        defaultClass={filterClass !== 'ALL' ? filterClass : defaultClass}
        defaultSubject={filterSubject !== 'ALL' ? filterSubject : defaultSubject}
        primaryActionLabel="Simpan ke Bank Soal Cloud"
        secondaryActionLabel="Langsung Pakai di Ujian CBT"
        onConfirmPrimary={handleConfirmPdfToBank}
        onConfirmSecondary={handleConfirmPdfToExam}
      />
    </div>
  );
}
