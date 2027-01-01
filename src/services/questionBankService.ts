import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { QuestionBankItem, QuestionDifficulty } from '../types/exam';

function safeIdSegment(raw: string, maxLen: number): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, maxLen) || 'x';
}

export function makeQuestionBankItemId(teacherUid: string): string {
  const uidPart = safeIdSegment(teacherUid, 32);
  const rand = Math.random().toString(36).slice(2, 8);
  return `qb_${uidPart}_${Date.now().toString(36)}_${rand}`.slice(0, 120);
}

export function subscribeQuestionBank(
  teacherUid: string,
  onData: (items: QuestionBankItem[]) => void,
  onError: (err: Error) => void
): () => void {
  const path = 'questionBank';
  const q = query(
    collection(db, path),
    where('teacherUid', '==', teacherUid),
    limit(150)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => d.data() as QuestionBankItem);
      items.sort((a, b) => {
        const subCmp = a.subject.localeCompare(b.subject, 'id');
        if (subCmp !== 0) return subCmp;
        return a.tpLabel.localeCompare(b.tpLabel, 'id');
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function saveQuestionBankItem(params: {
  teacherUid: string;
  existingItemId?: string;
  subject: string;
  className: string;
  tpLabel: string;
  difficulty: QuestionDifficulty;
  prompt: string;
  options: [string, string, string, string];
  correctIndex: number;
  points?: number;
}): Promise<string> {
  const itemId = params.existingItemId || makeQuestionBankItemId(params.teacherUid);
  const path = `questionBank/${itemId}`;
  const ref = doc(db, 'questionBank', itemId);

  const safePoints =
    typeof params.points === 'number' && Number.isFinite(params.points)
      ? Math.max(1, Math.min(100, Math.round(params.points)))
      : 10;

  const payload = {
    subject: params.subject.trim().slice(0, 80) || 'Umum',
    className: params.className.trim().slice(0, 40) || 'Kelas V',
    tpLabel: params.tpLabel.trim().slice(0, 160),
    difficulty: params.difficulty,
    prompt: params.prompt.trim().slice(0, 500),
    options: [
      params.options[0].trim().slice(0, 180) || 'Pilihan A',
      params.options[1].trim().slice(0, 180) || 'Pilihan B',
      params.options[2].trim().slice(0, 180) || 'Pilihan C',
      params.options[3].trim().slice(0, 180) || 'Pilihan D',
    ] as [string, string, string, string],
    correctIndex: Math.max(0, Math.min(3, Math.trunc(params.correctIndex))),
    points: safePoints,
    updatedAt: serverTimestamp(),
  };

  try {
    if (params.existingItemId) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, {
        itemId,
        teacherUid: params.teacherUid,
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
    return itemId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveBatchQuestionBankItems(params: {
  teacherUid: string;
  subject: string;
  className: string;
  items: Array<{
    tpLabel: string;
    difficulty: QuestionDifficulty;
    prompt: string;
    options: [string, string, string, string];
    correctIndex: number;
    points?: number;
  }>;
}): Promise<number> {
  if (params.items.length === 0) return 0;
  const batch = writeBatch(db);
  const cleanSubject = params.subject.trim().slice(0, 80) || 'Umum';
  const cleanClass = params.className.trim().slice(0, 40) || 'Kelas V';

  const slice = params.items.slice(0, 40);
  slice.forEach((item) => {
    const itemId = makeQuestionBankItemId(params.teacherUid);
    const ref = doc(db, 'questionBank', itemId);
    const safePoints =
      typeof item.points === 'number' && Number.isFinite(item.points)
        ? Math.max(1, Math.min(100, Math.round(item.points)))
        : 10;

    batch.set(ref, {
      itemId,
      teacherUid: params.teacherUid,
      subject: cleanSubject,
      className: cleanClass,
      tpLabel: item.tpLabel.trim().slice(0, 160),
      difficulty: item.difficulty,
      prompt: item.prompt.trim().slice(0, 500),
      options: [
        item.options[0].trim().slice(0, 180) || 'Pilihan A',
        item.options[1].trim().slice(0, 180) || 'Pilihan B',
        item.options[2].trim().slice(0, 180) || 'Pilihan C',
        item.options[3].trim().slice(0, 180) || 'Pilihan D',
      ],
      correctIndex: Math.max(0, Math.min(3, Math.trunc(item.correctIndex))),
      points: safePoints,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  try {
    await batch.commit();
    return slice.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'questionBank');
  }
}

export async function deleteQuestionBankItem(itemId: string): Promise<void> {
  const path = `questionBank/${itemId}`;
  try {
    await deleteDoc(doc(db, 'questionBank', itemId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedStarterQuestionBank(
  teacherUid: string,
  subject: string,
  className: string
): Promise<number> {
  const samples: Array<{
    tpLabel: string;
    difficulty: QuestionDifficulty;
    prompt: string;
    options: [string, string, string, string];
    correctIndex: number;
    points: number;
  }> = [
    {
      tpLabel: 'TP 1 - Pecahan & Operasi',
      difficulty: 'Mudah',
      prompt: 'Hasil dari 2/5 + 1/5 adalah ...',
      options: ['3/10', '3/5', '2/10', '1/5'],
      correctIndex: 1,
      points: 20,
    },
    {
      tpLabel: 'TP 1 - Pecahan & Operasi',
      difficulty: 'Sedang',
      prompt: 'Bentuk desimal dari pecahan 3/4 adalah ...',
      options: ['0,25', '0,50', '0,75', '0,80'],
      correctIndex: 2,
      points: 20,
    },
    {
      tpLabel: 'TP 2 - Bangun Datar',
      difficulty: 'Mudah',
      prompt: 'Keliling persegi panjang dengan panjang 12 cm dan lebar 8 cm adalah ...',
      options: ['20 cm', '32 cm', '40 cm', '96 cm'],
      correctIndex: 2,
      points: 20,
    },
    {
      tpLabel: 'TP 2 - Bangun Datar',
      difficulty: 'Sukar',
      prompt: 'Sebuah segitiga memiliki alas 14 cm dan tinggi 10 cm. Luas segitiga tersebut adalah ...',
      options: ['70 cm²', '140 cm²', '48 cm²', '24 cm²'],
      correctIndex: 0,
      points: 20,
    },
    {
      tpLabel: 'TP 3 - Pemecahan Masalah',
      difficulty: 'Sedang',
      prompt: 'Ibu membeli 2,5 kg gula lalu memakai 1,2 kg untuk membuat kue. Sisa gula ibu adalah ...',
      options: ['1,1 kg', '1,2 kg', '1,3 kg', '1,5 kg'],
      correctIndex: 2,
      points: 20,
    },
  ];

  const batch = writeBatch(db);
  samples.forEach((s) => {
    const itemId = makeQuestionBankItemId(teacherUid);
    const ref = doc(db, 'questionBank', itemId);
    batch.set(ref, {
      itemId,
      teacherUid,
      subject: subject.trim().slice(0, 80) || 'Matematika',
      className: className.trim().slice(0, 40) || 'Kelas V',
      tpLabel: s.tpLabel,
      difficulty: s.difficulty,
      prompt: s.prompt,
      options: s.options,
      correctIndex: s.correctIndex,
      points: s.points,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  try {
    await batch.commit();
    return samples.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'questionBank');
  }
}
