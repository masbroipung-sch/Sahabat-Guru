import { CheckCircle2, Target, Users } from './icons/SolarIconFamily';
import { useMemo } from 'react';
import { GradebookSheet } from '../services/gradebookService';
import { StudentRecord } from '../types';

interface RekapTpPanelProps {
  sheet: GradebookSheet;
  students: StudentRecord[];
}

interface TpSummaryItem {
  id: string;
  label: string;
  tpLabel: string;
  assessedCount: number;
  passedCount: number;
  belowCount: number;
  average: number | null;
  passedPct: number;
  enrichmentNames: string[];
  supportNames: string[];
}

export function RekapTpPanel({ sheet, students }: RekapTpPanelProps) {
  const tpItems = useMemo<TpSummaryItem[]>(() => {
    const columns = [
      ...sheet.shColumns.map((col) => ({
        id: col.id,
        label: col.label,
        tpLabel: col.tpLabel || col.label,
        isSas: false,
      })),
      ...(sheet.includeSas
        ? [
            {
              id: 'sas',
              label: 'SAS',
              tpLabel: 'Sumatif Akhir Semester',
              isSas: true,
            },
          ]
        : []),
    ];

    return columns.map((col) => {
      const scores: number[] = [];
      const enrichmentNames: string[] = [];
      const supportNames: string[] = [];
      let passedCount = 0;
      let belowCount = 0;

      students.forEach((stu) => {
        const row = sheet.rows[stu.id];
        const raw = col.isSas ? row?.sasScore : row?.shScores[col.id];
        if (!raw) return;
        const val = Number(raw);
        if (!Number.isFinite(val)) return;
        scores.push(val);
        if (val >= sheet.kktp) {
          passedCount += 1;
          if (val >= Math.min(95, sheet.kktp + 12)) {
            enrichmentNames.push(stu.name);
          }
        } else {
          belowCount += 1;
          supportNames.push(stu.name);
        }
      });

      const average =
        scores.length > 0
          ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10
          : null;
      const passedPct = scores.length > 0 ? Math.round((passedCount / scores.length) * 100) : 0;

      return {
        id: col.id,
        label: col.label,
        tpLabel: col.tpLabel,
        assessedCount: scores.length,
        passedCount,
        belowCount,
        average,
        passedPct,
        enrichmentNames,
        supportNames,
      };
    });
  }, [sheet, students]);

  const overallMastery = useMemo(() => {
    const withData = tpItems.filter((t) => t.assessedCount > 0);
    if (withData.length === 0) return 0;
    return Math.round(withData.reduce((sum, t) => sum + t.passedPct, 0) / withData.length);
  }, [tpItems]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="sg-glass-card flex items-center gap-3 rounded-[14px] px-4 py-3.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--acc)]/12 text-[var(--acc)] dark:bg-[var(--acc-dark)]/18 dark:text-[var(--acc-ink-dark)]">
            <Target className="h-[18px] w-[18px]" strokeWidth={1.75} />
          </div>
          <div>
            <p className="text-[11.5px] font-medium text-[#587078] dark:text-[#98AEB6]">Total TP / Kolom</p>
            <p className="font-mono text-[19px] font-bold text-[#1B2B31] dark:text-[#EAF2F4] tabular-nums">
              {tpItems.length}
            </p>
          </div>
        </div>
        <div className="sg-glass-card flex items-center gap-3 rounded-[14px] px-4 py-3.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/12 text-emerald-700 dark:bg-emerald-400/18 dark:text-emerald-300">
            <CheckCircle2 className="h-[18px] w-[18px]" strokeWidth={1.75} />
          </div>
          <div>
            <p className="text-[11.5px] font-medium text-[#587078] dark:text-[#98AEB6]">Rata-rata Ketuntasan</p>
            <p className="font-mono text-[19px] font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
              {overallMastery}%
            </p>
          </div>
        </div>
        <div className="sg-glass-card flex items-center gap-3 rounded-[14px] px-4 py-3.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-500/12 text-sky-700 dark:bg-sky-400/18 dark:text-sky-300">
            <Users className="h-[18px] w-[18px]" strokeWidth={1.75} />
          </div>
          <div>
            <p className="text-[11.5px] font-medium text-[#587078] dark:text-[#98AEB6]">Batas KKTP Aktif</p>
            <p className="font-mono text-[19px] font-bold text-[#1B2B31] dark:text-[#EAF2F4] tabular-nums">
              {sheet.kktp}
            </p>
          </div>
        </div>
      </div>

      <section className="sg-glass overflow-hidden rounded-[18px] divide-y divide-[var(--acc)]/10 dark:divide-white/10">
        {tpItems.map((tp) => {
          const belowPct = tp.assessedCount > 0 ? 100 - tp.passedPct : 0;
          return (
            <div key={tp.id} className="space-y-3 p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-[11.5px] font-semibold text-[var(--acc)] dark:text-[var(--acc-ink-dark)]">
                    {tp.label}
                  </p>
                  <h4 className="text-[14.5px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                    {tp.tpLabel}
                  </h4>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <p className="text-[15px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                    {tp.average !== null ? tp.average : '—'}
                    <span className="ml-1 font-sans text-[11px] font-normal text-[#587078] dark:text-[#98AEB6]">
                      rata-rata
                    </span>
                  </p>
                  <p className="text-[11.5px] text-[#587078] dark:text-[#98AEB6]">
                    {tp.passedCount} tuntas · {tp.belowCount} perlu bimbingan
                  </p>
                </div>
              </div>

              {/* Clean Stacked Progress Bar */}
              <div className="space-y-1">
                <div className="flex h-2.5 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                  {tp.assessedCount > 0 && (
                    <>
                      <div
                        className="h-full bg-emerald-500 transition-all"
                        style={{ width: `${tp.passedPct}%` }}
                      />
                      <div
                        className="h-full bg-rose-500 transition-all"
                        style={{ width: `${belowPct}%` }}
                      />
                    </>
                  )}
                </div>
                <div className="flex items-center justify-between text-[11px] text-[#587078] dark:text-[#98AEB6] tabular-nums">
                  <span>Ketuntasan {tp.passedPct}%</span>
                  <span>{tp.assessedCount} dari {students.length} murid sudah dinilai</span>
                </div>
              </div>

              {tp.assessedCount > 0 && (
                <div className="grid gap-3 pt-1 sm:grid-cols-2">
                  <div className="rounded-[12px] bg-emerald-500/[0.07] px-3.5 py-2.5 dark:bg-emerald-400/10">
                    <p className="text-[11.5px] font-semibold text-emerald-800 dark:text-emerald-300">
                      Siap Pengayaan ({tp.enrichmentNames.length})
                    </p>
                    <p className="mt-1 text-[12px] leading-relaxed text-[#3F5861] dark:text-[#A8BEC6]">
                      {tp.enrichmentNames.length > 0
                        ? tp.enrichmentNames.join(', ')
                        : 'Belum ada murid pada rentang pengayaan.'}
                    </p>
                  </div>
                  <div className="rounded-[12px] bg-rose-500/[0.07] px-3.5 py-2.5 dark:bg-rose-400/10">
                    <p className="text-[11.5px] font-semibold text-rose-800 dark:text-rose-300">
                      Perlu Pendampingan ({tp.supportNames.length})
                    </p>
                    <p className="mt-1 text-[12px] leading-relaxed text-[#3F5861] dark:text-[#A8BEC6]">
                      {tp.supportNames.length > 0
                        ? tp.supportNames.join(', ')
                        : 'Semua murid sudah tuntas pada TP ini.'}
                    </p>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </section>
    </div>
  );
}
