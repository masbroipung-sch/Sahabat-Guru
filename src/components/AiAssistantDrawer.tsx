import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  Copy,
  ExternalLink,
  Loader2,
  Plus,
  Scale,
  Send,
  ShieldAlert,
  Wand2,
  X,
} from './icons/SolarIconFamily';
import { useEffect, useMemo, useState } from 'react';
import {
  AI_CONTEXT_PROMPTS,
  DEFAULT_AI_PROMPTS,
  ROUTE_TITLES,
} from '../constants/navigation';
import { NavRoute, RegulationModuleKey, RegulationRecord } from '../types';
import {
  AiRegulatoryGrounding,
  getAiRegulatoryContext,
  getModuleMappingForRoute,
} from '../utils/regulatory';

interface AiAssistantDrawerProps {
  open: boolean;
  onClose: () => void;
  activeRoute: NavRoute;
  schoolName: string;
  schoolJenjang: string;
  regulations: RegulationRecord[];
  onOpenRegulations?: (moduleKey?: RegulationModuleKey, regulationId?: string) => void;
  onApplyTodos?: (items: string[]) => void;
  onApplyJournalDraft?: (text: string) => void;
}

interface AiMessage {
  id: string;
  sender: 'user' | 'assistant';
  title?: string;
  text: string;
  hint?: string;
  grounding?: AiRegulatoryGrounding;
  canSplitTodos?: boolean;
  canInsertJournal?: boolean;
}

export function AiAssistantDrawer({
  open,
  onClose,
  activeRoute,
  schoolName,
  schoolJenjang,
  regulations,
  onOpenRegulations,
  onApplyTodos,
  onApplyJournalDraft,
}: AiAssistantDrawerProps) {
  const suggestions = AI_CONTEXT_PROMPTS[activeRoute] ?? DEFAULT_AI_PROMPTS;
  const pageTitle = ROUTE_TITLES[activeRoute].title;

  const grounding = useMemo(
    () => getAiRegulatoryContext(activeRoute, schoolJenjang, regulations),
    [activeRoute, schoolJenjang, regulations]
  );
  const activeModuleMapping = useMemo(
    () => getModuleMappingForRoute(activeRoute),
    [activeRoute]
  );

  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<AiMessage[]>([]);
  const [isSending, setIsSending] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [appliedId, setAppliedId] = useState<string | null>(null);

  useEffect(() => {
    setMessages([]);
    setInput('');
  }, [activeRoute]);

  if (!open) return null;

  const handleRunSuggestion = (s: (typeof suggestions)[number]) => {
    const userMsg: AiMessage = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text: s.prompt,
    };
    const aiMsg: AiMessage = {
      id: `a-${Date.now() + 1}`,
      sender: 'assistant',
      title: s.draftTitle,
      text: s.draftBody,
      hint: s.applyHint,
      grounding,
      canSplitTodos: activeRoute === 'todo' && s.draftBody.includes('•'),
      canInsertJournal: activeRoute === 'jurnal-mengajar',
    };
    setMessages((prev) => [...prev, userMsg, aiMsg]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isSending) return;

    const userMsg: AiMessage = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text: trimmed,
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsSending(true);

    try {
      const response = await fetch('/api/gemini/assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: trimmed,
          contextTitle: pageTitle,
          schoolName,
          schoolJenjang,
          activeRegulations: grounding.activeRegulations.map((r) => r.label),
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data?.text) {
        throw new Error(data?.error || 'Gagal mendapatkan respons Asisten AI.');
      }

      const aiMsg: AiMessage = {
        id: `a-${Date.now() + 1}`,
        sender: 'assistant',
        title: `Bantuan AI — ${pageTitle}`,
        text: String(data.text).trim(),
        hint: 'Periksa kembali isi draf sebelum disimpan atau digunakan di kelas.',
        grounding,
        canSplitTodos: activeRoute === 'todo',
        canInsertJournal: activeRoute === 'jurnal-mengajar',
      };
      setMessages((prev) => [...prev, aiMsg]);
    } catch (err) {
      const errorMsg: AiMessage = {
        id: `a-err-${Date.now() + 1}`,
        sender: 'assistant',
        title: 'Tidak dapat memproses permintaan AI',
        text:
          err instanceof Error
            ? err.message
            : 'Terjadi kendala koneksi saat menghubungi server AI.',
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setIsSending(false);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Fallback ignored in restricted contexts
    }
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const handleApplyToTodos = (id: string, text: string) => {
    const items = text
      .split('\n')
      .map((line) => line.replace(/^[•\-*\d.]+\s*/, '').trim())
      .filter((line) => line.length > 6 && !line.endsWith(':'));
    if (items.length > 0 && onApplyTodos) {
      onApplyTodos(items);
      setAppliedId(id);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="sg-modal-backdrop absolute inset-0"
        onClick={onClose}
      />
      <section
        aria-label="Asisten AI Sahabat Guru"
        className="sg-glass-drawer relative z-10 flex h-dvh w-full max-w-[464px] flex-col"
        style={{ paddingRight: 'env(safe-area-inset-right)' }}
      >
        {/* Clean Modern Header */}
        <div
          className="shrink-0 border-b border-[var(--acc)]/10 bg-white/60 px-4 pb-3.5 backdrop-blur-xl dark:border-white/10 dark:bg-[#121C21]/75 sm:px-5 sm:pb-4"
          style={{ paddingTop: 'max(1rem, env(safe-area-inset-top))' }}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <div className="sg-glass-teal flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white">
                <Wand2 className="h-4 w-4" strokeWidth={1.65} />
              </div>
              <div className="min-w-0">
                <h2 className="text-[15.5px] font-bold tracking-[-0.02em] text-[#1B2B31] dark:text-[#EAF2F4]">
                  Asisten AI
                </h2>
                <p className="truncate text-[12px] text-[#587078] dark:text-[#98AEB6]">
                  {pageTitle} · {schoolJenjang}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup panel asisten"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#587078] transition-colors hover:bg-white/70 hover:text-[#1B2B31] dark:text-[#98AEB6] dark:hover:bg-white/10 dark:hover:text-[#EAF2F4]"
            >
              <X className="h-4 w-4" strokeWidth={1.65} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-5 sm:py-5">
          {/* Active Regulatory Grounding Summary */}
          <div className="sg-glass space-y-2 rounded-[16px] p-3.5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 items-center gap-1.5">
                <Scale className="h-3.5 w-3.5 shrink-0 text-[var(--acc)] dark:text-[var(--acc-dark)]" strokeWidth={1.65} />
                <p className="truncate text-[12px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                  Landasan Regulasi Aktif
                </p>
              </div>
              {onOpenRegulations && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenRegulations(activeModuleMapping?.key);
                  }}
                  className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-semibold text-[var(--acc)] hover:underline dark:text-[var(--acc-dark)]"
                >
                  Lihat
                  <ArrowUpRight className="h-3 w-3" strokeWidth={1.65} />
                </button>
              )}
            </div>
            <p className="text-[11.5px] leading-relaxed text-[#334A52] dark:text-[#C8DCE2]">
              <span className="font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">Jenis:</span>{' '}
              {grounding.documentType}
            </p>
            <p className="rounded-[10px] border border-cyan-200/75 bg-cyan-50/75 px-3 py-1.5 text-[11.5px] font-medium leading-snug text-[#0E7490] dark:border-cyan-400/20 dark:bg-cyan-500/14 dark:text-cyan-300">
              {grounding.requirementBanner}
            </p>
            {grounding.activeRegulations.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {grounding.activeRegulations.slice(0, 3).map((r) => (
                  <span
                    key={r.id}
                    className="rounded-[6px] border border-white/80 bg-white/70 px-2 py-0.5 text-[10.5px] font-semibold text-[#1B2B31] backdrop-blur-sm dark:border-white/10 dark:bg-white/8 dark:text-[#EAF2F4]"
                  >
                    {r.label}
                  </span>
                ))}
                {grounding.activeRegulations.length > 3 && (
                  <span className="px-1 py-0.5 text-[10.5px] text-[#587078] dark:text-[#98AEB6]">
                    +{grounding.activeRegulations.length - 3} lainnya
                  </span>
                )}
              </div>
            )}
            {(grounding.hasUnverified || grounding.hasRevokedWarning) && (
              <div className="sg-glass-colored flex items-start gap-1.5 rounded-[8px] bg-indigo-500/14 px-2.5 py-1.5 text-[11px] leading-snug text-indigo-800 dark:bg-indigo-500/18 dark:text-indigo-300">
                <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={1.65} />
                <span>
                  {grounding.hasUnverified
                    ? 'Terdapat acuan berstatus Belum Terverifikasi pada modul ini.'
                    : 'Terdapat regulasi lama berstatus Dicabut — AI hanya merujuk aturan aktif.'}
                </span>
              </div>
            )}
          </div>

          <p className="rounded-[12px] border border-white/75 bg-white/55 px-3.5 py-2 text-[11.5px] leading-relaxed text-[#587078] backdrop-blur-sm dark:border-white/10 dark:bg-white/5 dark:text-[#98AEB6]">
            Draf disusun oleh AI berlandaskan regulasi pendidikan aktif. Wajib ditinjau guru sebelum disimpan.
          </p>

          {/* Contextual quick suggestions */}
          <div>
            <p className="mb-2 text-[11.5px] font-semibold uppercase tracking-[0.05em] text-[#587078] dark:text-[#98AEB6]">
              Saran cepat untuk {pageTitle}
            </p>
            <div className="sg-glass divide-y divide-[var(--acc)]/10 overflow-hidden rounded-[16px] dark:divide-white/10">
              {suggestions.map((s) => (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => handleRunSuggestion(s)}
                  className="group flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-[13px] font-semibold text-[#1B2B31] transition-colors hover:bg-white/75 dark:text-[#EAF2F4] dark:hover:bg-white/8"
                >
                  <span>{s.label}</span>
                  <ArrowUpRight
                    className="h-3.5 w-3.5 shrink-0 text-[#587078] transition-colors group-hover:text-[var(--acc)] dark:text-[#98AEB6] dark:group-hover:text-[var(--acc-dark)]"
                    strokeWidth={1.65}
                  />
                </button>
              ))}
            </div>
          </div>

          {/* Conversation */}
          {messages.length > 0 && (
            <div className="space-y-3.5 border-t border-[var(--acc)]/12 pt-4 dark:border-white/10">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={
                    msg.sender === 'user'
                      ? 'sg-glass-teal ml-6 rounded-[14px] px-3.5 py-2.5 text-[13px] leading-relaxed text-white sm:ml-10'
                      : 'sg-glass rounded-[14px] p-4 text-[13px] text-[#1B2B31] dark:text-[#EAF2F4]'
                  }
                >
                  {msg.title && (
                    <p className="mb-2 text-[13px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                      {msg.title}
                    </p>
                  )}
                  <p
                    className={`whitespace-pre-line leading-[1.6] ${
                      msg.sender === 'user' ? 'text-white' : 'text-[#334A52] dark:text-[#C8DCE2]'
                    }`}
                  >
                    {msg.text}
                  </p>

                  {/* Regulatory Grounding Card inside AI response */}
                  {msg.sender === 'assistant' && msg.grounding && (
                    <div className="mt-3 space-y-2 rounded-[10px] border border-white/75 bg-white/60 p-3 text-[11.5px] backdrop-blur-sm dark:border-white/10 dark:bg-white/6">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                          Basis Regulasi &amp; Status Format
                        </span>
                        <span className="rounded-[5px] border border-indigo-500/25 bg-indigo-500/12 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700 dark:text-indigo-300">
                          Format Rekomendasi
                        </span>
                      </div>
                      <p className="text-[#587078] dark:text-[#98AEB6]">
                        Jenjang:{' '}
                        <strong className="text-[#1B2B31] dark:text-[#EAF2F4]">
                          {msg.grounding.jenjang}
                        </strong>{' '}
                        · Bukan format wajib pemerintah.
                      </p>

                      {msg.grounding.activeRegulations.length > 0 && (
                        <ul className="space-y-1">
                          {msg.grounding.activeRegulations.slice(0, 3).map((r) => (
                            <li key={r.id} className="flex items-center justify-between gap-2">
                              <span className="truncate text-[#334A52] dark:text-[#C8DCE2]">
                                • {r.label} ({r.statusLabel})
                              </span>
                              {r.sourceUrl && (
                                <a
                                  href={r.sourceUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex shrink-0 items-center gap-0.5 font-semibold text-[var(--acc)] hover:underline dark:text-[var(--acc-dark)]"
                                >
                                  Sumber
                                  <ExternalLink className="h-2.5 w-2.5" strokeWidth={1.65} />
                                </a>
                              )}
                            </li>
                          ))}
                        </ul>
                      )}

                      {msg.grounding.transitionWarnings.length > 0 && (
                        <div className="sg-glass-colored space-y-1 rounded-[7px] bg-indigo-500/14 px-2.5 py-1.5 text-[11px] leading-snug text-indigo-800 dark:bg-indigo-500/18 dark:text-indigo-300">
                          {msg.grounding.transitionWarnings.map((w, idx) => (
                            <p key={idx} className="flex items-start gap-1.5">
                              <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" strokeWidth={1.65} />
                              <span>{w}</span>
                            </p>
                          ))}
                        </div>
                      )}

                      <p className="border-t border-[var(--acc)]/10 pt-1.5 text-[11px] font-medium text-[#334A52] dark:border-white/10 dark:text-[#C8DCE2]">
                        {msg.grounding.disclaimer}
                      </p>
                    </div>
                  )}

                  {msg.hint && (
                    <p className="mt-2.5 text-[12px] text-[#587078] dark:text-[#98AEB6]">
                      {msg.hint}
                    </p>
                  )}

                  {msg.sender === 'assistant' && (
                    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[var(--acc)]/10 pt-3 dark:border-white/10">
                      <button
                        type="button"
                        onClick={() => handleCopy(msg.id, msg.text)}
                        className="sg-btn-secondary inline-flex h-8 items-center gap-1.5 px-3 text-[12px] font-semibold"
                      >
                        {copiedId === msg.id ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" strokeWidth={1.85} />
                            Disalin
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" strokeWidth={1.65} />
                            Salin draf
                          </>
                        )}
                      </button>

                      {msg.canSplitTodos && onApplyTodos && (
                        <button
                          type="button"
                          disabled={appliedId === msg.id}
                          onClick={() => handleApplyToTodos(msg.id, msg.text)}
                          className="sg-glass-teal inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[12px] font-semibold text-white disabled:opacity-60"
                        >
                          <Plus className="h-3.5 w-3.5" strokeWidth={1.65} />
                          {appliedId === msg.id ? 'Ditambahkan ke To-do' : 'Tambahkan ke To-do'}
                        </button>
                      )}

                      {msg.canInsertJournal && onApplyJournalDraft && (
                        <button
                          type="button"
                          disabled={appliedId === msg.id}
                          onClick={() => {
                            onApplyJournalDraft(msg.text);
                            setAppliedId(msg.id);
                          }}
                          className="sg-glass-teal inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[12px] font-semibold text-white disabled:opacity-60"
                        >
                          <Plus className="h-3.5 w-3.5" strokeWidth={1.65} />
                          {appliedId === msg.id ? 'Diterapkan ke draf' : 'Pakai di Jurnal baru'}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Input */}
        <form
          onSubmit={handleSubmit}
          className="shrink-0 border-t border-[var(--acc)]/10 bg-white/60 px-4 pt-3 backdrop-blur-xl dark:border-white/10 dark:bg-[#121C21]/75 sm:px-5"
          style={{ paddingBottom: 'max(0.875rem, env(safe-area-inset-bottom))' }}
        >
          <div className="sg-input flex items-center gap-2 rounded-full py-1 pl-4 pr-1.5 transition-colors">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={`Tanyakan bantuan untuk ${pageTitle}...`}
              className="min-h-[36px] w-full bg-transparent text-[13.5px] text-[#1B2B31] placeholder:text-[#587078] focus:outline-none dark:text-[#EAF2F4] dark:placeholder:text-[#98AEB6]"
            />
            <button
              type="submit"
              disabled={isSending}
              aria-label="Kirim permintaan"
              className="sg-glass-teal flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white disabled:opacity-60"
            >
              {isSending ? (
                <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.65} />
              ) : (
                <Send className="h-4 w-4" strokeWidth={1.65} />
              )}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
