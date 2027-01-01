import {
  AlertTriangle,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Scale,
  ShieldAlert,
  ShieldCheck,
} from './icons/SolarIconFamily';
import { useState } from 'react';
import { REGULATION_STATUS_META } from '../data/regulatoryKnowledgeBase';
import { RegulationModuleKey, RegulationRecord } from '../types';
import { getModuleMappingByKey, getRegulationsForModule } from '../utils/regulatory';

interface RegulatoryContextBarProps {
  moduleKey: RegulationModuleKey;
  regulations: RegulationRecord[];
  onOpenRegulations?: (moduleKey: RegulationModuleKey, regulationId?: string) => void;
  className?: string;
}

const REQUIREMENT_SHORT: Record<
  'wajib' | 'campuran' | 'praktik-baik' | 'belum-terverifikasi',
  string
> = {
  wajib: 'Acuan wajib',
  campuran: 'Wajib & fleksibel',
  'praktik-baik': 'Praktik baik',
  'belum-terverifikasi': 'Perlu verifikasi',
};

export function RegulatoryContextBar({
  moduleKey,
  regulations,
  onOpenRegulations,
  className = '',
}: RegulatoryContextBarProps) {
  const [expanded, setExpanded] = useState(false);

  const mapping = getModuleMappingByKey(moduleKey);
  const moduleRegs = getRegulationsForModule(moduleKey, regulations);
  const unverifiedRegs = moduleRegs.filter((r) => r.status === 'belum-terverifikasi');
  const revokedRegs = moduleRegs.filter((r) => r.status === 'dicabut');
  const hasWarning = unverifiedRegs.length > 0 || revokedRegs.length > 0;

  return (
    <div className={`${className}`}>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          className={`inline-flex h-8 items-center gap-2 rounded-full px-3.5 text-[12px] font-semibold transition-all ${
            hasWarning
              ? 'sg-btn-ai'
              : 'sg-btn-secondary'
          }`}
        >
          {hasWarning ? (
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" strokeWidth={1.65} />
          ) : (
            <Scale className="h-3.5 w-3.5 shrink-0 text-[var(--acc)] dark:text-[var(--acc-dark)]" strokeWidth={1.65} />
          )}
          <span>Dasar regulasi</span>
          <span className="font-medium opacity-75">
            · {REQUIREMENT_SHORT[mapping.requirementType]}
          </span>
          {unverifiedRegs.length > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-indigo-500/18 px-1.5 py-0.5 text-[10.5px] font-bold tabular-nums text-indigo-700 dark:text-indigo-300">
              <ShieldAlert className="h-3 w-3" strokeWidth={1.65} />
              {unverifiedRegs.length}
            </span>
          )}
          {expanded ? (
            <ChevronUp className="h-3.5 w-3.5 shrink-0" strokeWidth={1.65} />
          ) : (
            <ChevronDown className="h-3.5 w-3.5 shrink-0" strokeWidth={1.65} />
          )}
        </button>

        {onOpenRegulations && expanded && (
          <button
            type="button"
            onClick={() => onOpenRegulations(moduleKey)}
            className="sg-btn-soft inline-flex h-8 items-center gap-1 px-3.5 text-[12px] font-semibold"
          >
            Pusat Regulasi
            <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.65} />
          </button>
        )}
      </div>

      {expanded && (
        <div className="sg-glass mt-2.5 space-y-3 rounded-[18px] p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-[14px] border border-emerald-200/75 bg-emerald-50/75 p-3.5 dark:border-emerald-400/20 dark:bg-emerald-500/12">
              <p className="mb-1 flex items-center gap-1.5 text-[12px] font-bold text-emerald-800 dark:text-emerald-300">
                <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.65} />
                Ketentuan Wajib
              </p>
              <p className="text-[12.5px] leading-relaxed text-[#334A52] dark:text-[#C8DCE2]">
                {mapping.mandatoryScope}
              </p>
            </div>
            <div className="rounded-[14px] border border-indigo-200/75 bg-indigo-50/75 p-3.5 dark:border-indigo-400/20 dark:bg-indigo-500/12">
              <p className="mb-1 text-[12px] font-bold text-indigo-800 dark:text-indigo-300">
                Praktik Baik / Opsional
              </p>
              <p className="text-[12.5px] leading-relaxed text-[#334A52] dark:text-[#C8DCE2]">
                {mapping.optionalScope}
              </p>
            </div>
          </div>

          <p className="text-[12.5px] leading-relaxed text-[#587078] dark:text-[#98AEB6]">
            <strong className="text-[#1B2B31] dark:text-[#EAF2F4]">Catatan:</strong>{' '}
            {mapping.operationalGuidance}
          </p>

          {revokedRegs.length > 0 && (
            <div className="sg-glass-danger relative flex items-start gap-2 overflow-hidden rounded-[12px] px-3.5 py-2.5 text-[12px] text-rose-700 dark:text-rose-300">
              <AlertTriangle className="relative mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={1.65} />
              <span className="relative">
                Regulasi dicabut (arsip):{' '}
                <strong>
                  {revokedRegs.map((r) => `${r.number} Tahun ${r.year}`).join(', ')}
                </strong>
                .
              </span>
            </div>
          )}

          <div className="divide-y divide-[var(--acc)]/10 overflow-hidden rounded-[12px] border border-white/75 dark:divide-white/10 dark:border-white/10">
            {moduleRegs.map((reg) => {
              const st = REGULATION_STATUS_META[reg.status];
              return (
                <div
                  key={reg.id}
                  className="flex flex-col gap-2 bg-white/55 px-3.5 py-2.5 backdrop-blur-sm dark:bg-[#162126]/65 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[12.5px] font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                        {reg.number} Tahun {reg.year}
                      </span>
                      <span
                        className="inline-flex items-center gap-1 rounded-[6px] border px-1.5 py-0.5 text-[11px] font-semibold leading-none backdrop-blur-sm"
                        style={{
                          color: st.textColor,
                          backgroundColor: st.bgColor,
                          borderColor: st.borderColor,
                        }}
                      >
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ backgroundColor: st.dotColor }}
                        />
                        {st.label}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[12px] text-[#587078] dark:text-[#98AEB6]">{reg.title}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {reg.sourceUrl && (
                      <a
                        href={reg.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="sg-btn-secondary inline-flex h-8 items-center gap-1 px-3 text-[12px] font-semibold"
                      >
                        Sumber
                        <ExternalLink className="h-3 w-3" strokeWidth={1.65} />
                      </a>
                    )}
                    {onOpenRegulations && (
                      <button
                        type="button"
                        onClick={() => onOpenRegulations(moduleKey, reg.id)}
                        className="sg-btn-soft inline-flex h-8 items-center px-3 text-[12px] font-semibold"
                      >
                        Detail
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
