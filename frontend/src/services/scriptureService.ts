// Scripture Service to fetch full, live Bible and Quran scriptures in French

export interface BibleBook {
  id: string;
  name: string;
  chapters: number;
}

export interface QuranSurah {
  number: number;
  name: string;
  englishName: string;
  englishNameTranslation: string;
  numberOfAyahs: number;
}

export interface ScriptureVerse {
  number: number;
  text: string;
  reference: string;
}

export interface ParsedReference {
  type: 'Bible' | 'Coran';
  bookId?: string;
  surahNumber?: number;
  bookName: string;
  chapter: number;
  verseStart?: number;
  verseEnd?: number;
}

// Même convention que services/api.ts : VITE_API_URL inclut le suffixe /api.
const API_BASE = ((import.meta as any).env?.VITE_API_URL || 'http://localhost:8000/api').replace(/\/$/, '');

export const BIBLE_BOOKS: BibleBook[] = [
  { id: 'genesis', name: 'Genèse', chapters: 50 },
  { id: 'exodus', name: 'Exode', chapters: 40 },
  { id: 'leviticus', name: 'Lévitique', chapters: 27 },
  { id: 'numbers', name: 'Nombres', chapters: 36 },
  { id: 'deuteronomy', name: 'Deutéronome', chapters: 34 },
  { id: 'joshua', name: 'Josué', chapters: 24 },
  { id: 'judges', name: 'Juges', chapters: 21 },
  { id: 'ruth', name: 'Ruth', chapters: 4 },
  { id: '1samuel', name: '1 Samuel', chapters: 31 },
  { id: '2samuel', name: '2 Samuel', chapters: 24 },
  { id: '1kings', name: '1 Rois', chapters: 22 },
  { id: '2kings', name: '2 Rois', chapters: 25 },
  { id: '1chronicles', name: '1 Chroniques', chapters: 29 },
  { id: '2chronicles', name: '2 Chroniques', chapters: 36 },
  { id: 'ezra', name: 'Esdras', chapters: 10 },
  { id: 'nehemiah', name: 'Néhémie', chapters: 13 },
  { id: 'esther', name: 'Esther', chapters: 10 },
  { id: 'job', name: 'Job', chapters: 42 },
  { id: 'psalms', name: 'Psaumes', chapters: 150 },
  { id: 'proverbs', name: 'Proverbes', chapters: 31 },
  { id: 'ecclesiastes', name: 'Ecclésiaste', chapters: 12 },
  { id: 'songofsongs', name: 'Cantique des Cantiques', chapters: 8 },
  { id: 'isaiah', name: 'Ésaïe', chapters: 66 },
  { id: 'jeremiah', name: 'Jérémie', chapters: 52 },
  { id: 'lamentations', name: 'Lamentations', chapters: 5 },
  { id: 'ezekiel', name: 'Ézéchiel', chapters: 48 },
  { id: 'daniel', name: 'Daniel', chapters: 12 },
  { id: 'hosea', name: 'Osée', chapters: 14 },
  { id: 'joel', name: 'Joël', chapters: 3 },
  { id: 'amos', name: 'Amos', chapters: 9 },
  { id: 'obadiah', name: 'Abdias', chapters: 1 },
  { id: 'jonah', name: 'Jonas', chapters: 4 },
  { id: 'micah', name: 'Michée', chapters: 7 },
  { id: 'nahum', name: 'Nahum', chapters: 3 },
  { id: 'habakkuk', name: 'Habacuc', chapters: 3 },
  { id: 'zephaniah', name: 'Sophonie', chapters: 3 },
  { id: 'haggai', name: 'Aggée', chapters: 2 },
  { id: 'zechariah', name: 'Zacharie', chapters: 14 },
  { id: 'malachi', name: 'Malachie', chapters: 4 },
  { id: 'matthew', name: 'Matthieu', chapters: 28 },
  { id: 'mark', name: 'Marc', chapters: 16 },
  { id: 'luke', name: 'Luc', chapters: 24 },
  { id: 'john', name: 'Jean', chapters: 21 },
  { id: 'acts', name: 'Actes', chapters: 28 },
  { id: 'romans', name: 'Romains', chapters: 16 },
  { id: '1corinthians', name: '1 Corinthiens', chapters: 16 },
  { id: '2corinthians', name: '2 Corinthiens', chapters: 13 },
  { id: 'galatians', name: 'Galates', chapters: 6 },
  { id: 'ephesians', name: 'Éphésiens', chapters: 6 },
  { id: 'philippians', name: 'Philippiens', chapters: 4 },
  { id: 'colossians', name: 'Colossiens', chapters: 4 },
  { id: '1thessalonians', name: '1 Thessaloniciens', chapters: 5 },
  { id: '2thessalonians', name: '2 Thessaloniciens', chapters: 3 },
  { id: '1timothy', name: '1 Timothée', chapters: 6 },
  { id: '2timothy', name: '2 Timothée', chapters: 4 },
  { id: 'titus', name: 'Tite', chapters: 3 },
  { id: 'philemon', name: 'Philémon', chapters: 1 },
  { id: 'hebrews', name: 'Hébreux', chapters: 13 },
  { id: 'james', name: 'Jacques', chapters: 5 },
  { id: '1peter', name: '1 Pierre', chapters: 5 },
  { id: '2peter', name: '2 Pierre', chapters: 3 },
  { id: '1john', name: '1 Jean', chapters: 5 },
  { id: '2john', name: '2 Jean', chapters: 1 },
  { id: '3john', name: '3 Jean', chapters: 1 },
  { id: 'jude', name: 'Jude', chapters: 1 },
  { id: 'revelation', name: 'Apocalypse', chapters: 22 }
];

// Liste COMPLÈTE des 114 sourates — repli hors-ligne.
// Source des métadonnées : alquran.cloud (même API que le backend) ;
// noms français dans le style de la traduction Hamidullah.
export const FALLBACK_SURAHS: QuranSurah[] = [
  { number: 1, name: "الفاتحة", englishName: "Al-Fatihah", englishNameTranslation: "L'Ouverture", numberOfAyahs: 7 },
  { number: 2, name: "البقرة", englishName: "Al-Baqarah", englishNameTranslation: "La Vache", numberOfAyahs: 286 },
  { number: 3, name: "آل عمران", englishName: "Al-Imran", englishNameTranslation: "La Famille d'Imran", numberOfAyahs: 200 },
  { number: 4, name: "النساء", englishName: "An-Nisa", englishNameTranslation: "Les Femmes", numberOfAyahs: 176 },
  { number: 5, name: "المائدة", englishName: "Al-Ma'idah", englishNameTranslation: "La Table Servie", numberOfAyahs: 120 },
  { number: 6, name: "الأنعام", englishName: "Al-An'am", englishNameTranslation: "Les Bestiaux", numberOfAyahs: 165 },
  { number: 7, name: "الأعراف", englishName: "Al-A'raf", englishNameTranslation: "Les Murailles", numberOfAyahs: 206 },
  { number: 8, name: "الأنفال", englishName: "Al-Anfal", englishNameTranslation: "Le Butin", numberOfAyahs: 75 },
  { number: 9, name: "التوبة", englishName: "At-Tawbah", englishNameTranslation: "Le Repentir", numberOfAyahs: 129 },
  { number: 10, name: "يونس", englishName: "Yunus", englishNameTranslation: "Jonas", numberOfAyahs: 109 },
  { number: 11, name: "هود", englishName: "Hud", englishNameTranslation: "Hud", numberOfAyahs: 123 },
  { number: 12, name: "يوسف", englishName: "Yusuf", englishNameTranslation: "Joseph", numberOfAyahs: 111 },
  { number: 13, name: "الرعد", englishName: "Ar-Ra'd", englishNameTranslation: "Le Tonnerre", numberOfAyahs: 43 },
  { number: 14, name: "إبراهيم", englishName: "Ibrahim", englishNameTranslation: "Abraham", numberOfAyahs: 52 },
  { number: 15, name: "الحجر", englishName: "Al-Hijr", englishNameTranslation: "Al-Hijr", numberOfAyahs: 99 },
  { number: 16, name: "النحل", englishName: "An-Nahl", englishNameTranslation: "Les Abeilles", numberOfAyahs: 128 },
  { number: 17, name: "الإسراء", englishName: "Al-Isra", englishNameTranslation: "Le Voyage Nocturne", numberOfAyahs: 111 },
  { number: 18, name: "الكهف", englishName: "Al-Kahf", englishNameTranslation: "La Caverne", numberOfAyahs: 110 },
  { number: 19, name: "مريم", englishName: "Maryam", englishNameTranslation: "Marie", numberOfAyahs: 98 },
  { number: 20, name: "طه", englishName: "Ta-Ha", englishNameTranslation: "Ta-Ha", numberOfAyahs: 135 },
  { number: 21, name: "الأنبياء", englishName: "Al-Anbiya", englishNameTranslation: "Les Prophètes", numberOfAyahs: 112 },
  { number: 22, name: "الحج", englishName: "Al-Hajj", englishNameTranslation: "Le Pèlerinage", numberOfAyahs: 78 },
  { number: 23, name: "المؤمنون", englishName: "Al-Mu'minun", englishNameTranslation: "Les Croyants", numberOfAyahs: 118 },
  { number: 24, name: "النور", englishName: "An-Nur", englishNameTranslation: "La Lumière", numberOfAyahs: 64 },
  { number: 25, name: "الفرقان", englishName: "Al-Furqan", englishNameTranslation: "Le Discernement", numberOfAyahs: 77 },
  { number: 26, name: "الشعراء", englishName: "Ash-Shu'ara", englishNameTranslation: "Les Poètes", numberOfAyahs: 227 },
  { number: 27, name: "النمل", englishName: "An-Naml", englishNameTranslation: "Les Fourmis", numberOfAyahs: 93 },
  { number: 28, name: "القصص", englishName: "Al-Qasas", englishNameTranslation: "Le Récit", numberOfAyahs: 88 },
  { number: 29, name: "العنكبوت", englishName: "Al-Ankabut", englishNameTranslation: "L'Araignée", numberOfAyahs: 69 },
  { number: 30, name: "الروم", englishName: "Ar-Rum", englishNameTranslation: "Les Romains", numberOfAyahs: 60 },
  { number: 31, name: "لقمان", englishName: "Luqman", englishNameTranslation: "Luqman", numberOfAyahs: 34 },
  { number: 32, name: "السجدة", englishName: "As-Sajdah", englishNameTranslation: "La Prosternation", numberOfAyahs: 30 },
  { number: 33, name: "الأحزاب", englishName: "Al-Ahzab", englishNameTranslation: "Les Coalisés", numberOfAyahs: 73 },
  { number: 34, name: "سبأ", englishName: "Saba", englishNameTranslation: "Saba", numberOfAyahs: 54 },
  { number: 35, name: "فاطر", englishName: "Fatir", englishNameTranslation: "Le Créateur", numberOfAyahs: 45 },
  { number: 36, name: "يس", englishName: "Ya-Sin", englishNameTranslation: "Ya-Sin", numberOfAyahs: 83 },
  { number: 37, name: "الصافات", englishName: "As-Saffat", englishNameTranslation: "Les Rangées", numberOfAyahs: 182 },
  { number: 38, name: "ص", englishName: "Sad", englishNameTranslation: "Sad", numberOfAyahs: 88 },
  { number: 39, name: "الزمر", englishName: "Az-Zumar", englishNameTranslation: "Les Groupes", numberOfAyahs: 75 },
  { number: 40, name: "غافر", englishName: "Ghafir", englishNameTranslation: "Le Pardonneur", numberOfAyahs: 85 },
  { number: 41, name: "فصلت", englishName: "Fussilat", englishNameTranslation: "Les Versets Détaillés", numberOfAyahs: 54 },
  { number: 42, name: "الشورى", englishName: "Ash-Shura", englishNameTranslation: "La Consultation", numberOfAyahs: 53 },
  { number: 43, name: "الزخرف", englishName: "Az-Zukhruf", englishNameTranslation: "L'Ornement", numberOfAyahs: 89 },
  { number: 44, name: "الدخان", englishName: "Ad-Dukhan", englishNameTranslation: "La Fumée", numberOfAyahs: 59 },
  { number: 45, name: "الجاثية", englishName: "Al-Jathiyah", englishNameTranslation: "L'Agenouillée", numberOfAyahs: 37 },
  { number: 46, name: "الأحقاف", englishName: "Al-Ahqaf", englishNameTranslation: "Al-Ahqaf", numberOfAyahs: 35 },
  { number: 47, name: "محمد", englishName: "Muhammad", englishNameTranslation: "Muhammad", numberOfAyahs: 38 },
  { number: 48, name: "الفتح", englishName: "Al-Fath", englishNameTranslation: "La Victoire Éclatante", numberOfAyahs: 29 },
  { number: 49, name: "الحجرات", englishName: "Al-Hujurat", englishNameTranslation: "Les Appartements", numberOfAyahs: 18 },
  { number: 50, name: "ق", englishName: "Qaf", englishNameTranslation: "Qaf", numberOfAyahs: 45 },
  { number: 51, name: "الذاريات", englishName: "Adh-Dhariyat", englishNameTranslation: "Qui Éparpillent", numberOfAyahs: 60 },
  { number: 52, name: "الطور", englishName: "At-Tur", englishNameTranslation: "Le Mont", numberOfAyahs: 49 },
  { number: 53, name: "النجم", englishName: "An-Najm", englishNameTranslation: "L'Étoile", numberOfAyahs: 62 },
  { number: 54, name: "القمر", englishName: "Al-Qamar", englishNameTranslation: "La Lune", numberOfAyahs: 55 },
  { number: 55, name: "الرحمن", englishName: "Ar-Rahman", englishNameTranslation: "Le Tout Miséricordieux", numberOfAyahs: 78 },
  { number: 56, name: "الواقعة", englishName: "Al-Waqi'ah", englishNameTranslation: "L'Événement", numberOfAyahs: 96 },
  { number: 57, name: "الحديد", englishName: "Al-Hadid", englishNameTranslation: "Le Fer", numberOfAyahs: 29 },
  { number: 58, name: "المجادلة", englishName: "Al-Mujadila", englishNameTranslation: "La Discussion", numberOfAyahs: 22 },
  { number: 59, name: "الحشر", englishName: "Al-Hashr", englishNameTranslation: "L'Exode", numberOfAyahs: 24 },
  { number: 60, name: "الممتحنة", englishName: "Al-Mumtahanah", englishNameTranslation: "L'Éprouvée", numberOfAyahs: 13 },
  { number: 61, name: "الصف", englishName: "As-Saff", englishNameTranslation: "Le Rang", numberOfAyahs: 14 },
  { number: 62, name: "الجمعة", englishName: "Al-Jumu'ah", englishNameTranslation: "Le Vendredi", numberOfAyahs: 11 },
  { number: 63, name: "المنافقون", englishName: "Al-Munafiqun", englishNameTranslation: "Les Hypocrites", numberOfAyahs: 11 },
  { number: 64, name: "التغابن", englishName: "At-Taghabun", englishNameTranslation: "La Grande Perte", numberOfAyahs: 18 },
  { number: 65, name: "الطلاق", englishName: "At-Talaq", englishNameTranslation: "Le Divorce", numberOfAyahs: 12 },
  { number: 66, name: "التحريم", englishName: "At-Tahrim", englishNameTranslation: "L'Interdiction", numberOfAyahs: 12 },
  { number: 67, name: "الملك", englishName: "Al-Mulk", englishNameTranslation: "La Royauté", numberOfAyahs: 30 },
  { number: 68, name: "القلم", englishName: "Al-Qalam", englishNameTranslation: "La Plume", numberOfAyahs: 52 },
  { number: 69, name: "الحاقة", englishName: "Al-Haqqah", englishNameTranslation: "Celle Qui Montre la Vérité", numberOfAyahs: 52 },
  { number: 70, name: "المعارج", englishName: "Al-Ma'arij", englishNameTranslation: "Les Voies d'Ascension", numberOfAyahs: 44 },
  { number: 71, name: "نوح", englishName: "Nuh", englishNameTranslation: "Noé", numberOfAyahs: 28 },
  { number: 72, name: "الجن", englishName: "Al-Jinn", englishNameTranslation: "Les Djinns", numberOfAyahs: 28 },
  { number: 73, name: "المزمل", englishName: "Al-Muzzammil", englishNameTranslation: "L'Enveloppé", numberOfAyahs: 20 },
  { number: 74, name: "المدثر", englishName: "Al-Muddaththir", englishNameTranslation: "Le Revêtu d'un Manteau", numberOfAyahs: 56 },
  { number: 75, name: "القيامة", englishName: "Al-Qiyamah", englishNameTranslation: "La Résurrection", numberOfAyahs: 40 },
  { number: 76, name: "الإنسان", englishName: "Al-Insan", englishNameTranslation: "L'Homme", numberOfAyahs: 31 },
  { number: 77, name: "المرسلات", englishName: "Al-Mursalat", englishNameTranslation: "Les Envoyés", numberOfAyahs: 50 },
  { number: 78, name: "النبأ", englishName: "An-Naba", englishNameTranslation: "La Nouvelle", numberOfAyahs: 40 },
  { number: 79, name: "النازعات", englishName: "An-Nazi'at", englishNameTranslation: "Les Anges Qui Arrachent", numberOfAyahs: 46 },
  { number: 80, name: "عبس", englishName: "Abasa", englishNameTranslation: "Il s'est Renfrogné", numberOfAyahs: 42 },
  { number: 81, name: "التكوير", englishName: "At-Takwir", englishNameTranslation: "L'Obscurcissement", numberOfAyahs: 29 },
  { number: 82, name: "الانفطار", englishName: "Al-Infitar", englishNameTranslation: "La Rupture", numberOfAyahs: 19 },
  { number: 83, name: "المطففين", englishName: "Al-Mutaffifin", englishNameTranslation: "Les Fraudeurs", numberOfAyahs: 36 },
  { number: 84, name: "الانشقاق", englishName: "Al-Inshiqaq", englishNameTranslation: "La Déchirure", numberOfAyahs: 25 },
  { number: 85, name: "البروج", englishName: "Al-Buruj", englishNameTranslation: "Les Constellations", numberOfAyahs: 22 },
  { number: 86, name: "الطارق", englishName: "At-Tariq", englishNameTranslation: "L'Astre Nocturne", numberOfAyahs: 17 },
  { number: 87, name: "الأعلى", englishName: "Al-A'la", englishNameTranslation: "Le Très-Haut", numberOfAyahs: 19 },
  { number: 88, name: "الغاشية", englishName: "Al-Ghashiyah", englishNameTranslation: "L'Enveloppante", numberOfAyahs: 26 },
  { number: 89, name: "الفجر", englishName: "Al-Fajr", englishNameTranslation: "L'Aube", numberOfAyahs: 30 },
  { number: 90, name: "البلد", englishName: "Al-Balad", englishNameTranslation: "La Cité", numberOfAyahs: 20 },
  { number: 91, name: "الشمس", englishName: "Ash-Shams", englishNameTranslation: "Le Soleil", numberOfAyahs: 15 },
  { number: 92, name: "الليل", englishName: "Al-Layl", englishNameTranslation: "La Nuit", numberOfAyahs: 21 },
  { number: 93, name: "الضحى", englishName: "Ad-Duha", englishNameTranslation: "Le Jour Montant", numberOfAyahs: 11 },
  { number: 94, name: "الشرح", englishName: "Ash-Sharh", englishNameTranslation: "L'Épanouissement", numberOfAyahs: 8 },
  { number: 95, name: "التين", englishName: "At-Tin", englishNameTranslation: "Le Figuier", numberOfAyahs: 8 },
  { number: 96, name: "العلق", englishName: "Al-Alaq", englishNameTranslation: "L'Adhérence", numberOfAyahs: 19 },
  { number: 97, name: "القدر", englishName: "Al-Qadr", englishNameTranslation: "La Destinée", numberOfAyahs: 5 },
  { number: 98, name: "البينة", englishName: "Al-Bayyinah", englishNameTranslation: "La Preuve", numberOfAyahs: 8 },
  { number: 99, name: "الزلزلة", englishName: "Az-Zalzalah", englishNameTranslation: "La Secousse", numberOfAyahs: 8 },
  { number: 100, name: "العاديات", englishName: "Al-Adiyat", englishNameTranslation: "Les Coursiers", numberOfAyahs: 11 },
  { number: 101, name: "القارعة", englishName: "Al-Qari'ah", englishNameTranslation: "Le Fracas", numberOfAyahs: 11 },
  { number: 102, name: "التكاثر", englishName: "At-Takathur", englishNameTranslation: "La Course aux Richesses", numberOfAyahs: 8 },
  { number: 103, name: "العصر", englishName: "Al-Asr", englishNameTranslation: "Le Temps", numberOfAyahs: 3 },
  { number: 104, name: "الهمزة", englishName: "Al-Humazah", englishNameTranslation: "Les Calomniateurs", numberOfAyahs: 9 },
  { number: 105, name: "الفيل", englishName: "Al-Fil", englishNameTranslation: "L'Éléphant", numberOfAyahs: 5 },
  { number: 106, name: "قريش", englishName: "Quraysh", englishNameTranslation: "Quraysh", numberOfAyahs: 4 },
  { number: 107, name: "الماعون", englishName: "Al-Ma'un", englishNameTranslation: "L'Ustensile", numberOfAyahs: 7 },
  { number: 108, name: "الكوثر", englishName: "Al-Kawthar", englishNameTranslation: "L'Abondance", numberOfAyahs: 3 },
  { number: 109, name: "الكافرون", englishName: "Al-Kafirun", englishNameTranslation: "Les Incrédules", numberOfAyahs: 6 },
  { number: 110, name: "النصر", englishName: "An-Nasr", englishNameTranslation: "Le Secours", numberOfAyahs: 3 },
  { number: 111, name: "المسد", englishName: "Al-Masad", englishNameTranslation: "Les Fibres", numberOfAyahs: 5 },
  { number: 112, name: "الإخلاص", englishName: "Al-Ikhlas", englishNameTranslation: "Le Monothéisme Pur", numberOfAyahs: 4 },
  { number: 113, name: "الفلق", englishName: "Al-Falaq", englishNameTranslation: "L'Aube Naissante", numberOfAyahs: 5 },
  { number: 114, name: "الناس", englishName: "An-Nas", englishNameTranslation: "Les Hommes", numberOfAyahs: 6 },
];

export const scriptureService = {
  // --- BIBLE ---
  getBibleBooks(): BibleBook[] {
    return BIBLE_BOOKS;
  },

  async fetchBibleChapter(bookId: string, chapter: number): Promise<ScriptureVerse[]> {
    const bookName = BIBLE_BOOKS.find(b => b.id === bookId)?.name || bookId;
    // Plusieurs tentatives espacées : le serveur gratuit met parfois
    // ~1 minute à se réveiller (démarrage à froid). Avant ce correctif,
    // un seul réessai après 3 s échouait pendant le démarrage à froid
    // et la fonction AFFIACHAIT alors les versets de Genèse 1 étiquetés
    // avec le livre et le chapitre demandés — le « slicer » du rapport
    // v4 affichait donc un faux passage pour n'importe quelle
    // référence. En cas d'échec réel, on lève maintenant une erreur
    // claire plutôt que d'inventer un texte.
    let data: any = null;
    let lastError: any = null;
    for (const delay of [0, 4000, 10000]) {
      if (delay > 0) await new Promise(resolve => setTimeout(resolve, delay));
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 45000);
        try {
          const res = await fetch(`${API_BASE}/bible?book=${bookId}&chapter=${chapter}`, { signal: controller.signal });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          data = await res.json();
        } finally {
          clearTimeout(timer);
        }
        lastError = null;
        break;
      } catch (e) {
        lastError = e;
      }
    }
    if (lastError) {
      throw new Error("Le serveur des Écritures ne répond pas pour le moment. Vérifiez votre connexion, puis réessayez dans un instant.");
    }

    // labs.bible.org retourne un tableau de versets directement
    // Notre proxy retourne { reference, text, translation_name, verses: [...] }
    const verses = data?.verses ?? data;

    if (Array.isArray(verses) && verses.length > 0) {
      return verses.map((v: any) => ({
        number: parseInt(v.verse ?? v.numberInSurah ?? '0'),
        text: (v.text ?? '').trim(),
        reference: `${bookName} ${v.chapter ?? chapter}:${v.verse ?? ''}`
      }));
    }
    throw new Error("Aucun verset trouvé pour ce chapitre.");
  },

  // --- QURAN ---
  async fetchQuranSurahs(): Promise<QuranSurah[]> {
    // Liste des 114 sourates depuis l'API du Coran (alquran.cloud),
    // d'abord via le proxy du backend (/quran/surahs), puis en direct.
    // Les noms français de la liste locale complète sont conservés ;
    // cette même liste sert de repli hors-ligne.
    const mapSurahs = (list: any[]): QuranSurah[] => list.map((s: any) => {
      const local = FALLBACK_SURAHS.find(f => f.number === s.number);
      return {
        number: s.number,
        name: s.name,
        englishName: s.englishName,
        englishNameTranslation: local?.englishNameTranslation || s.englishNameTranslation,
        numberOfAyahs: s.numberOfAyahs
      };
    });

    try {
      const res = await fetch(`${API_BASE}/quran/surahs`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (Array.isArray(data.data) && data.data.length === 114) {
        return mapSurahs(data.data);
      }
      throw new Error("Liste des sourates incomplète.");
    } catch (backendError) {
      try {
        const res = await fetch('https://api.alquran.cloud/v1/surah');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        if (Array.isArray(data.data) && data.data.length === 114) {
          return mapSurahs(data.data);
        }
        throw new Error("Liste des sourates incomplète.");
      } catch (directError) {
        console.warn("Liste des sourates : utilisation de la liste locale complète (hors-ligne)", directError);
        return FALLBACK_SURAHS;
      }
    }
  },

  async fetchQuranSurah(surahNumber: number): Promise<ScriptureVerse[]> {
    const mapAyahs = (data: any): ScriptureVerse[] => {
      const surahName = data.englishNameTranslation || data.englishName;
      return data.ayahs.map((ayah: any) => ({
        number: ayah.numberInSurah,
        text: ayah.text.trim(),
        reference: `Sourate ${surahName} (${surahNumber}:${ayah.numberInSurah})`
      }));
    };

    // Tentative via le proxy du backend (avec réessais pendant un
    // éventuel démarrage à froid), puis en direct chez alquran.cloud —
    // deux sources RÉELLES. Avant ce correctif, tout échec affichait
    // les versets d'Al-Fatihah étiquetés avec le numéro de la sourate
    // demandée : un faux texte, comme pour la Bible (rapport v4).
    for (const delay of [0, 4000, 10000]) {
      if (delay > 0) await new Promise(resolve => setTimeout(resolve, delay));
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 45000);
        try {
          const res = await fetch(`${API_BASE}/quran?surah=${surahNumber}`, { signal: controller.signal });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const data = await res.json();
          if (data.data && data.data.ayahs) return mapAyahs(data.data);
        } finally {
          clearTimeout(timer);
        }
        throw new Error("Aucun verset trouvé.");
      } catch { /* on réessaie, puis on tente la source directe */ }
    }

    try {
      const res = await fetch(`https://api.alquran.cloud/v1/surah/${surahNumber}/fr.hamidullah`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (data.data && data.data.ayahs) return mapAyahs(data.data);
    } catch { /* échec réel : erreur claire ci-dessous */ }

    throw new Error("Le serveur des Écritures ne répond pas pour le moment. Vérifiez votre connexion, puis réessayez dans un instant.");
  },

  // --- RECHERCHE CORAN ---
  async searchQuran(query: string): Promise<ScriptureVerse[]> {
    if (!query || query.trim().length < 3) return [];
    try {
      const encodedQuery = encodeURIComponent(query.trim());
      const res = await fetch(`https://api.alquran.cloud/v1/search/${encodedQuery}/all/fr.hamidullah`);
      if (!res.ok) return [];
      const data = await res.json();
      if (data.data && data.data.results && data.data.results.length > 0) {
        return data.data.results.slice(0, 15).map((r: any) => ({
          number: r.numberInSurah,
          text: r.text.trim(),
          reference: `Sourate ${r.surah.englishNameTranslation || r.surah.englishName} (${r.surah.number}:${r.numberInSurah})`
        }));
      }
      return [];
    } catch (error) {
      console.warn("Erreur recherche Coran", error);
      return [];
    }
  },

  searchBibleLocal(query: string, scriptureLibrary: any[]): ScriptureVerse[] {
    const q = query.toLowerCase().trim();
    if (q.length < 2) return [];
    return scriptureLibrary
      .filter(item =>
        item.source === 'Bible' &&
        (item.text.toLowerCase().includes(q) || item.reference.toLowerCase().includes(q))
      )
      .map(item => ({ number: 1, text: item.text, reference: item.reference }));
  },

  // --- PARSEUR DE RÉFÉRENCE ---
  parseReferenceText(input: string): ParsedReference | null {
    if (!input) return null;
    const clean = input.toLowerCase().trim();
    const isQuran = clean.startsWith("sourate") || clean.startsWith("coran") || clean.startsWith("sura") || clean.startsWith("quran");
    const numbers = clean.match(/\d+/g)?.map(Number);
    if (!numbers || numbers.length === 0) return null;

    if (isQuran) {
      const surahNumber = numbers[0];
      const verseStart = numbers.length > 1 ? numbers[1] : undefined;
      const verseEnd = numbers.length > 2 ? numbers[2] : undefined;
      const customSurah = FALLBACK_SURAHS.find(s => s.number === surahNumber);
      const name = customSurah ? `Sourate ${customSurah.englishNameTranslation}` : `Sourate ${surahNumber}`;
      return { type: 'Coran', surahNumber, bookName: name, chapter: surahNumber, verseStart, verseEnd };
    } else {
      let bestBook: BibleBook | null = null;
      for (const book of BIBLE_BOOKS) {
        if (clean.includes(book.name.toLowerCase())) { bestBook = book; break; }
      }
      if (!bestBook) {
        const guess = clean.split(/\s+/)[0];
        bestBook = BIBLE_BOOKS.find(b => b.id.startsWith(guess) || b.name.toLowerCase().startsWith(guess)) || null;
      }
      // Aucun livre reconnu : on renvoie null (l'écran affiche alors un
      // message « référence non comprise ») plutôt que de retomber sur
      // Genèse par défaut — c'était l'autre moitié du bug du « slicer ».
      if (!bestBook) return null;
      const chapter = numbers[0] || 1;
      const verseStart = numbers.length > 1 ? numbers[1] : undefined;
      const verseEnd = numbers.length > 2 ? numbers[2] : undefined;
      return { type: 'Bible', bookId: bestBook.id, bookName: bestBook.name, chapter, verseStart, verseEnd };
    }
  },

  async fetchByReference(ref: ParsedReference): Promise<ScriptureVerse[]> {
    let verses: ScriptureVerse[] = [];
    if (ref.type === 'Bible' && ref.bookId) {
      verses = await this.fetchBibleChapter(ref.bookId, ref.chapter);
    } else if (ref.type === 'Coran' && ref.surahNumber) {
      verses = await this.fetchQuranSurah(ref.surahNumber);
    }
    if (verses.length === 0) return [];
    if (ref.verseStart !== undefined) {
      const start = ref.verseStart;
      const end = ref.verseEnd !== undefined ? ref.verseEnd : start;
      return verses.filter(v => v.number >= start && v.number <= end);
    }
    return verses;
  }
};