import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Save,
  TrendingUp,
} from './icons/SolarIconFamily';
import { useEffect, useMemo, useState } from 'react';
import {
  computeEffectiveRemedialScore,
  makeRemedialDocId,
  saveRemedialEntry,
  subscribeGradebookRemedials,
} from '../services/gradeExtrasService';
import { GradebookSheet } from '../services/gradebookService';
import { StudentRecord } from '../types';
import {
  RemedialEntry,
  RemedialStatus,
  RemedialStrategy,
} from '../types/exam';

interface RemidialTarget {
  key: string;
  studentId: string;
  studentName: string;
  columnId: string;
  columnLabel: string;
  tpLabel: string;
  originalScore: number;
}

interface RemidialPanelProps {
  sheetId: string | null;
  cloudUid: string | null;
  sheet: GradebookSheet;
  students: StudentRecord[];
  onApplyScoreToGradebook: (studentId: string, columnId: string, newScore: number) => void;
}

interface DraftState {
  remedialScore: string;
  strategy: RemedialStrategy;
  status: RemedialStatus;
  scheduledDate: string;
  note: string;
}

export function RemidialPanel({
  sheetId,
  cloudUid,
  sheet,
  students,
  onApplyScoreToGradebook,
}: RemidialPanelProps) {
  const [records, setRecords] = useState<Record<string, RemedialEntry>>({});
  const [drafts, setDrafts] = useState<Record<string, DraftState>>({});
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<'ALL' | RemedialStatus>('ALL');
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!sheetId || !cloudUid) {
      setRecords({});
      return;
    }
    const unsub = subscribeGradebookRemedials(
      sheetId,
      cloudUid,
      (map) => setRecords(map),
      () => {}
    );
    return unsub;
  }, [sheetId, cloudUid]);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice((p) => (p === msg ? null : p)), 3200);
  };

  // Scan gradebook sheet automatically for any score below KKTP (plus any already-saved remedial entries)
  const targets = useMemo<RemidialTarget[]>(() => {
    const map = new Map<string, RemidialTarget>();
    const stuById = new Map(students.map((s) => [s.id, s]));

    students.forEach((stu) => {
      const row = sheet.rows[stu.id];
      if (!row) return;
      sheet.shColumns.forEach((col) => {
        const raw = row.shScores[col.id];
        if (!raw) return;
        const num = Number(raw);
        if (Number.isFinite(num) && num < sheet.kktp) {
          const id = makeRemedialDocId(stu.id, col.id);
          map.set(id, {
            key: id,
            studentId: stu.id,
            studentName: stu.name,
            columnId: col.id,
            columnLabel: col.label,
            tpLabel: col.tpLabel,
            originalScore: Math.round(num),
          });
        }
      });
      if (sheet.includeSas && row.sasScore) {
        const num = Number(row.sasScore);
        if (Number.isFinite(num) && num < sheet.kktp) {
          const id = makeRemedialDocId(stu.id, 'sas');
          map.set(id, {
            key: id,
            studentId: stu.id,
            studentName: stu.name,
            columnId: 'sas',
            columnLabel: 'SAS',
            tpLabel: 'Sumatif Akhir Semester',
            originalScore: Math.round(num),
          });
        }
      }
    });

    // Include previously completed remedial rows so teachers can still see history
    Object.values(records).forEach((rec) => {
      if (!map.has(rec.remedialId)) {
        const stu = stuById.get(rec.studentId);
        map.set(rec.remedialId, {
          key: rec.remedialId,
          studentId: rec.studentId,
          studentName: stu?.name || rec.studentName,
          columnId: rec.columnId,
          columnLabel: rec.columnLabel,
          tpLabel: rec.columnId === 'sas' ? 'Sumatif Akhir Semester' : 'Sumatif Harian',
          originalScore: rec.originalScore,
        });
      }
    });

    return Array.from(map.values()).sort((a, b) => {
      const nameCmp = a.studentName.localeCompare(b.studentName, 'id');
      if (nameCmp !== 0) return nameCmp;
      return a.columnLabel.localeCompare(b.columnLabel, 'id');
    });
  }, [students, sheet, records]);

  const getDraft = (t: RemidialTarget): DraftState => {
    if (drafts[t.key]) return drafts[t.key];
    const saved = records[t.key];
    if (saved) {
      return {
        remedialScore: String(saved.remedialScore),
        strategy: saved.strategy,
        status: saved.status,
        scheduledDate: saved.scheduledDate,
        note: saved.note,
      };
    }
    return {
      remedialScore: String(Math.min(100, Math.max(t.originalScore, sheet.kktp))),
      strategy: 'best',
      status: 'belum',
      scheduledDate: '',
      note: '',
    };
  };

  const setDraftField = (key: string, target: RemidialTarget, patch: Partial<DraftState>) => {
    setDrafts((prev) => ({
      ...prev,
      [key]: { ...getDraft(target), ...patch },
    }));
  };

  const filteredTargets = useMemo(() => {
    if (filterStatus === 'ALL') return targets;
    return targets.filter((t) => (records[t.key]?.status || getDraft(t).status) === filterStatus);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targets, filterStatus, records, drafts]);

  const stats = useMemo(() => {
    let belum = 0;
    let terjadwal = 0;
    let tuntas = 0;
    targets.forEach((t) => {
      const st = records[t.key]?.status || 'belum';
      if (st === 'tuntas') tuntas += 1;
      else if (st === 'terjadwal') terjadwal += 1;
      else belum += 1;
    });
    return { total: targets.length, belum, terjadwal, tuntas };
  }, [targets, records]);

  const handleSaveAndApply = async (target: RemidialTarget, applyToGradebook: boolean) => {
    const draft = getDraft(target);
    const remNum = Math.max(0, Math.min(100, Math.round(Number(draft.remedialScore) || 0)));
    const nextStatus: RemedialStatus = applyToGradebook
      ? remNum >= sheet.kktp
        ? 'tuntas'
        : draft.status
      : draft.status;

    setSavingKey(target.key);
    try {
      if (sheetId && cloudUid) {
        await saveRemedialEntry({
          sheetId,
          teacherUid: cloudUid,
          studentId: target.studentId,
          studentName: target.studentName,
          columnId: target.columnId,
          columnLabel: target.columnLabel,
          originalScore: target.originalScore,
          remedialScore: remNum,
          strategy: draft.strategy,
          status: nextStatus,
          scheduledDate: draft.scheduledDate,
          note: draft.note,
        });
      }

      if (applyToGradebook) {
        const finalScore = computeEffectiveRemedialScore(
          target.originalScore,
          remNum,
          draft.strategy,
          sheet.kktp
        );
        onApplyScoreToGradebook(target.studentId, target.columnId, finalScore);
        flashNotice(
          `Nilai remidial ${target.studentName} (${target.columnLabel}) diterapkan menjadi ${finalScore} di Daftar Nilai.`
        );
      } else {
        flashNotice(`Catatan remidial ${target.studentName} disimpan.`);
      }
    } finally {
      setSavingKey(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* KPI Summary */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="sg-glass-card flex items-center gap-3 rounded-[14px] px-4 py-3.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--acc)]/12 text-[var(--acc)] dark:bg-[var(--acc-dark)]/18 dark:text-[var(--acc-ink-dark)]">
            <TrendingUp className="h-[18px] w-[18px]" strokeWidth={1.75} />
          </div>
          <div>
            <p className="text-[11.5px] font-medium text-[#587078] dark:text-[#98AEB6]">Total Item</p>
            <p className="font-mono text-[19px] font-bold leading-tight text-[#1B2B31] dark:text-[#EAF2F4] tabular-nums">
              {stats.total}
            </p>
          </div>
        </div>

        <div className="sg-glass-card flex items-center gap-3 rounded-[14px] px-4 py-3.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-500/12 text-rose-700 dark:bg-rose-400/18 dark:text-rose-300">
            <AlertCircle className="h-[18px] w-[18px]" strokeWidth={1.75} />
          </div>
          <div>
            <p className="text-[11.5px] font-medium text-[#587078] dark:text-[#98AEB6]">Belum Remidial</p>
            <p className="font-mono text-[19px] font-bold leading-tight text-rose-700 dark:text-rose-300 tabular-nums">
              {stats.belum}
            </p>
          </div>
        </div>

        <div className="sg-glass-card flex items-center gap-3 rounded-[14px] px-4 py-3.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-500/12 text-indigo-700 dark:bg-indigo-400/18 dark:text-indigo-300">
            <Clock className="h-[18px] w-[18px]" strokeWidth={1.75} />
          </div>
          <div>
            <p className="text-[11.5px] font-medium text-[#587078] dark:text-[#98AEB6]">Terjadwal</p>
            <p className="font-mono text-[19px] font-bold leading-tight text-indigo-700 dark:text-indigo-300 tabular-nums">
              {stats.terjadwal}
            </p>
          </div>
        </div>

        <div className="sg-glass-card flex items-center gap-3 rounded-[14px] px-4 py-3.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/12 text-emerald-700 dark:bg-emerald-400/18 dark:text-emerald-300">
            <CheckCircle2 className="h-[18px] w-[18px]" strokeWidth={1.75} />
          </div>
          <div>
            <p className="text-[11.5px] font-medium text-[#587078] dark:text-[#98AEB6]">Tuntas</p>
            <p className="font-mono text-[19px] font-bold leading-tight text-emerald-700 dark:text-emerald-300 tabular-nums">
              {stats.tuntas}
            </p>
          </div>
        </div>
      </div>

      {/* Filter & Info */}
      <section className="sg-glass overflow-hidden rounded-[18px]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--acc)]/10 px-4 py-3 dark:border-white/10">
          <div>
            <h3 className="text-[14.5px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
              Daftar Tindak Lanjut Remidial (KKTP {sheet.kktp})
            </h3>
            <p className="text-[11.5px] text-[#587078] dark:text-[#98AEB6]">
              Siswa dengan nilai di bawah KKTP muncul otomatis. Terapkan hasil remidial langsung ke Leger Daftar Nilai.
            </p>
          </div>

          <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-white/[0.06]">
            {([
              { id: 'ALL', label: 'Semua' },
              { id: 'belum', label: 'Belum' },
              { id: 'terjadwal', label: 'Terjadwal' },
              { id: 'tuntas', label: 'Tuntas' },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterStatus(tab.id)}
                className={`rounded-md px-2.5 py-1 text-[11.5px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  filterStatus === tab.id
                    ? 'bg-white text-[#0B5962] shadow-sm dark:bg-[#1E333C] dark:text-[#7CE0EA]'
                    : 'text-[#587078] hover:text-[#1B2B31] dark:text-[#98AEB6] dark:hover:text-[#EAF2F4]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {notice && (
          <div className="border-b border-emerald-500/20 bg-emerald-500/10 px-4 py-2 text-[12px] font-medium text-emerald-800 dark:text-emerald-200">
            {notice}
          </div>
        )}

        {filteredTargets.length === 0 ? (
          <div className="px-6 py-12 text-center space-y-1.5">
            <p className="text-[14px] font-semibold text-emerald-700 dark:text-emerald-300">
              {targets.length === 0
                ? 'Semua nilai yang terisi sudah memenuhi KKTP'
                : 'Tidak ada item remidial pada filter ini'}
            </p>
            <p className="text-[12.5px] text-[#587078] dark:text-[#98AEB6]">
              Ketika ada nilai Sumatif Harian atau SAS di bawah {sheet.kktp}, nama murid otomatis masuk ke daftar ini.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="sg-table-grid w-full min-w-[900px] text-[12px]">
              <thead>
                <tr>
                  <th className="px-3.5 py-2.5 text-left">Murid &amp; Asesmen</th>
                  <th className="w-20 px-2 py-2.5 text-center">Nilai Awal</th>
                  <th className="w-24 px-2 py-2.5 text-center">Nilai Remidial</th>
                  <th className="w-36 px-2 py-2.5 text-center">Aturan Olahan</th>
                  <th className="w-32 px-2 py-2.5 text-center">Tanggal</th>
                  <th className="w-28 px-2 py-2.5 text-center">Status</th>
                  <th className="min-w-[160px] px-2.5 py-2.5 text-left">Catatan / Tindakan</th>
                  <th className="w-40 px-3 py-2.5 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filteredTargets.map((target) => {
                  const draft = getDraft(target);
                  const saved = records[target.key];
                  const status = draft.status;
                  const busy = savingKey === target.key;

                  return (
                    <tr key={target.key}>
                      <td className="px-3.5 py-2.5">
                        <p className="font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                          {target.studentName}
                        </p>
                        <p className="text-[11px] text-[#587078] dark:text-[#98AEB6]">
                          {target.columnLabel} · {target.tpLabel || 'TP'}
                        </p>
                      </td>
                      <td className="px-2 py-2.5 text-center font-mono font-bold text-rose-700 dark:text-rose-300 tabular-nums">
                        {target.originalScore}
                      </td>
                      <td className="px-2 py-2.5 text-center">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={draft.remedialScore}
                          onChange={(e) =>
                            setDraftField(target.key, target, { remedialScore: e.target.value })
                          }
                          className="sg-input h-8 w-16 rounded-lg px-1.5 text-center font-mono text-[12px] font-semibold"
                        />
                      </td>
                      <td className="px-2 py-2.5 text-center">
                        <select
                          value={draft.strategy}
                          onChange={(e) =>
                            setDraftField(target.key, target, {
                              strategy: e.target.value as RemedialStrategy,
                            })
                          }
                          className="sg-input h-8 w-full rounded-lg px-2 text-[11.5px]"
                        >
                          <option value="best">Nilai Terbaik</option>
                          <option value="kktp">Batas KKTP ({sheet.kktp})</option>
                          <option value="remedial">Nilai Remidial</option>
                        </select>
                      </td>
                      <td className="px-2 py-2.5 text-center">
                        <input
                          type="date"
                          value={draft.scheduledDate}
                          onChange={(e) =>
                            setDraftField(target.key, target, { scheduledDate: e.target.value })
                          }
                          className="sg-input h-8 w-full rounded-lg px-1.5 text-[11px]"
                        />
                      </td>
                      <td className="px-2 py-2.5 text-center">
                        <select
                          value={status}
                          onChange={(e) =>
                            setDraftField(target.key, target, {
                              status: e.target.value as RemedialStatus,
                            })
                          }
                          className="sg-input h-8 w-full rounded-lg px-2 text-[11.5px] font-semibold"
                        >
                          <option value="belum">Belum</option>
                          <option value="terjadwal">Terjadwal</option>
                          <option value="tuntas">Tuntas</option>
                        </select>
                      </td>
                      <td className="px-2.5 py-2.5">
                        <input
                          type="text"
                          value={draft.note}
                          onChange={(e) =>
                            setDraftField(target.key, target, { note: e.target.value })
                          }
                          placeholder="Contoh: Bimbingan ulang soal cerita"
                          className="sg-input h-8 w-full rounded-lg px-2.5 text-[11.5px]"
                        />
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleSaveAndApply(target, false)}
                            title="Simpan catatan tanpa mengubah Leger"
                            className="sg-btn-soft inline-flex h-8 items-center gap-1 px-2.5 text-[11px] font-semibold whitespace-nowrap shrink-0 disabled:opacity-50"
                          >
                            <Save className="h-3 w-3" strokeWidth={1.85} />
                            <span>Simpan</span>
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleSaveAndApply(target, true)}
                            title="Simpan dan terapkan nilai ke Daftar Nilai"
                            className="sg-glass-teal inline-flex h-8 items-center rounded-full px-3 text-[11px] font-semibold text-white whitespace-nowrap shrink-0 disabled:opacity-50"
                          >
                            {saved?.status === 'tuntas' ? 'Terapkan Lagi' : 'Terapkan'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
