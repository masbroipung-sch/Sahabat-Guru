# Security Specification — Mode Ujian Online Realtime

## 1. Data Invariants
1. Setiap `examSessions/{token}` wajib dimiliki satu guru terverifikasi (`teacherUid == request.auth.uid`, `email_verified == true`), dengan `token` berformat `^[A-Z0-9]{4,12}$`.
2. Kunci jawaban (`examSessions/{token}/private/answerKey`) terisolasi di subkoleksi privat sehingga siswa yang membuka `/?mode=ujian` tidak pernah dapat membaca kunci jawaban sebelum/sesudah mengerjakan.
3. Siswa hanya dapat membaca satu dokumen `examSessions/{token}` secara spesifik (`get`) jika `isActive == true` dan mereka mengetahui token persisnya. Siswa **tidak boleh** melakukan `list` terhadap semua sesi ujian guru.
4. Daftar nilai/kiriman siswa (`examSessions/{token}/submissions/{studentId}`) tidak dapat dibaca publik (`allow get, list` hanya untuk guru pemilik sesi).
5. Siswa hanya boleh membuat (`create`) satu dokumen jawaban per `studentId` selama sesi `isActive == true`, tanpa field nilai palsu (`score`, `correctCount`, `totalQuestions`, `gradedAt` dilarang saat create) dan dengan `status == 'submitted'` serta `submittedAt == request.time`.
6. Hanya guru pemilik sesi yang dapat menilai (`update` dengan `affectedKeys().hasOnly(['status', 'score', 'correctCount', 'totalQuestions', 'gradedAt'])`) atau menghapus percobaan untuk reset ujian.

## 2. "Dirty Dozen" Payloads (Harus Ditolak `PERMISSION_DENIED`)
1. **Unauthenticated Session Create**: Membuat `examSessions/MTK5A` tanpa login Google.
2. **Identity Spoofing**: Guru A mencoba membuat `examSessions/MTK5A` dengan `teacherUid` milik Guru B.
3. **Unverified Email**: Akun dengan `email_verified: false` mencoba membuat sesi ujian.
4. **Ghost Field / Shadow Update**: Siswa menambahkan `{ isAdmin: true, score: 100 }` saat create submission.
5. **Public List Scraping**: Pengunjung anonim menjalankan `getDocs(collection(db, 'examSessions'))`.
6. **Answer Key Theft**: Pengunjung anonim mencoba `getDoc(doc(db, 'examSessions/MTK5A/private/answerKey'))`.
7. **Submission Snooping**: Siswa mencoba membaca `examSessions/MTK5A/submissions/stu-1` atau listing seluruh kiriman kelas.
8. **Closed Exam Submission**: Siswa mencoba submit ke sesi dengan `isActive: false`.
9. **Double Submit / Overwrite**: Siswa mencoba `update` atau `setDoc` ulang pada `submissions/{studentId}` yang sudah ada.
10. **Token Poisoning**: Membuat sesi dengan token 1.5KB atau karakter tidak valid (`mtk$5a!`).
11. **Oversized Array / Payload**: Mengirim `answers` berjumlah > 40 elemen atau `questions` > 40 soal.
12. **Client Timestamp Forgery**: Mengirim `submittedAt` atau `createdAt` palsu yang bukan `request.time`.
