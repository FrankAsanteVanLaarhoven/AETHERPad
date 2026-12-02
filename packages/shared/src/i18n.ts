export interface LanguageMeta {
  code: string;
  name: string;
  nativeName: string;
  bcp47: string;
  dir: 'ltr' | 'rtl';
  region: string;
}

export const SUPPORTED_LANGUAGES: readonly LanguageMeta[] = [
  { code: 'en', name: 'English', nativeName: 'English', bcp47: 'en-US', dir: 'ltr', region: 'Global' },
  { code: 'es', name: 'Spanish', nativeName: 'Español', bcp47: 'es-ES', dir: 'ltr', region: 'Europe / Americas' },
  { code: 'fr', name: 'French', nativeName: 'Français', bcp47: 'fr-FR', dir: 'ltr', region: 'Europe / Africa' },
  { code: 'de', name: 'German', nativeName: 'Deutsch', bcp47: 'de-DE', dir: 'ltr', region: 'Europe' },
  { code: 'pt', name: 'Portuguese', nativeName: 'Português', bcp47: 'pt-BR', dir: 'ltr', region: 'Americas / Europe' },
  { code: 'it', name: 'Italian', nativeName: 'Italiano', bcp47: 'it-IT', dir: 'ltr', region: 'Europe' },
  { code: 'nl', name: 'Dutch', nativeName: 'Nederlands', bcp47: 'nl-NL', dir: 'ltr', region: 'Europe' },
  { code: 'pl', name: 'Polish', nativeName: 'Polski', bcp47: 'pl-PL', dir: 'ltr', region: 'Europe' },
  { code: 'sv', name: 'Swedish', nativeName: 'Svenska', bcp47: 'sv-SE', dir: 'ltr', region: 'Nordics' },
  { code: 'no', name: 'Norwegian', nativeName: 'Norsk', bcp47: 'nb-NO', dir: 'ltr', region: 'Nordics' },
  { code: 'da', name: 'Danish', nativeName: 'Dansk', bcp47: 'da-DK', dir: 'ltr', region: 'Nordics' },
  { code: 'fi', name: 'Finnish', nativeName: 'Suomi', bcp47: 'fi-FI', dir: 'ltr', region: 'Nordics' },
  { code: 'cs', name: 'Czech', nativeName: 'Čeština', bcp47: 'cs-CZ', dir: 'ltr', region: 'Europe' },
  { code: 'el', name: 'Greek', nativeName: 'Ελληνικά', bcp47: 'el-GR', dir: 'ltr', region: 'Europe' },
  { code: 'tr', name: 'Turkish', nativeName: 'Türkçe', bcp47: 'tr-TR', dir: 'ltr', region: 'Europe / Asia' },
  { code: 'ru', name: 'Russian', nativeName: 'Русский', bcp47: 'ru-RU', dir: 'ltr', region: 'Eurasia' },
  { code: 'uk', name: 'Ukrainian', nativeName: 'Українська', bcp47: 'uk-UA', dir: 'ltr', region: 'Europe' },
  { code: 'ar', name: 'Arabic', nativeName: 'العربية', bcp47: 'ar-SA', dir: 'rtl', region: 'MENA' },
  { code: 'he', name: 'Hebrew', nativeName: 'עברית', bcp47: 'he-IL', dir: 'rtl', region: 'Middle East' },
  { code: 'fa', name: 'Persian', nativeName: 'فارسی', bcp47: 'fa-IR', dir: 'rtl', region: 'Middle East' },
  { code: 'ur', name: 'Urdu', nativeName: 'اردو', bcp47: 'ur-PK', dir: 'rtl', region: 'South Asia' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', bcp47: 'hi-IN', dir: 'ltr', region: 'South Asia' },
  { code: 'bn', name: 'Bengali', nativeName: 'বাংলা', bcp47: 'bn-BD', dir: 'ltr', region: 'South Asia' },
  { code: 'ta', name: 'Tamil', nativeName: 'தமிழ்', bcp47: 'ta-IN', dir: 'ltr', region: 'South Asia' },
  { code: 'zh-CN', name: 'Chinese (Simplified)', nativeName: '中文(简体)', bcp47: 'zh-CN', dir: 'ltr', region: 'East Asia' },
  { code: 'ja', name: 'Japanese', nativeName: '日本語', bcp47: 'ja-JP', dir: 'ltr', region: 'East Asia' },
  { code: 'ko', name: 'Korean', nativeName: '한국어', bcp47: 'ko-KR', dir: 'ltr', region: 'East Asia' },
  { code: 'vi', name: 'Vietnamese', nativeName: 'Tiếng Việt', bcp47: 'vi-VN', dir: 'ltr', region: 'Southeast Asia' },
  { code: 'th', name: 'Thai', nativeName: 'ไทย', bcp47: 'th-TH', dir: 'ltr', region: 'Southeast Asia' },
  { code: 'sw', name: 'Swahili', nativeName: 'Kiswahili', bcp47: 'sw-KE', dir: 'ltr', region: 'East Africa' },
] as const;

export type SupportedLangCode = (typeof SUPPORTED_LANGUAGES)[number]['code'];

export type UIMessageKey =
  | 'pad'
  | 'blackboard'
  | 'codeLab'
  | 'pmBoard'
  | 'tutorPrompter'
  | 'meetingsShare'
  | 'split'
  | 'inviteQR'
  | 'movablePiP'
  | 'cameraMic'
  | 'screenRecord'
  | 'worldClock'
  | 'translate'
  | 'voice'
  | 'pacing'
  | 'green'
  | 'yellow'
  | 'red'
  | 'liveSync'
  | 'offlineMode'
  | 'study'
  | 'join'
  | 'global';

const BASE_EN: Record<UIMessageKey, string> = {
  pad: 'Pad',
  blackboard: 'Blackboard',
  codeLab: 'Code Lab',
  pmBoard: 'PM Board',
  tutorPrompter: 'Tutor & Prompter',
  meetingsShare: 'Meetings & Share',
  split: 'Split',
  inviteQR: 'Invite & QR',
  movablePiP: 'Movable PiP',
  cameraMic: 'Camera & Mic',
  screenRecord: 'Screen Record',
  worldClock: 'World Clock',
  translate: 'Translate',
  voice: 'Voice',
  pacing: 'Pacing',
  green: 'Green',
  yellow: 'Yellow',
  red: 'Red',
  liveSync: 'Live Sync',
  offlineMode: 'Offline PWA',
  study: 'Study',
  join: 'Join',
  global: 'Global',
};

export const UI_TRANSLATIONS: Record<string, Partial<Record<UIMessageKey, string>>> = {
  en: BASE_EN,
  es: { pad: 'Bloc', blackboard: 'Pizarra', codeLab: 'Lab Código', pmBoard: 'Tablero', tutorPrompter: 'Tutor y Guion', meetingsShare: 'Reuniones', split: 'Dividir', inviteQR: 'Invitar QR', movablePiP: 'PiP Móvil', cameraMic: 'Cámara y Mic', screenRecord: 'Grabar Pantalla', worldClock: 'Reloj Mundial', translate: 'Traducir', voice: 'Voz', pacing: 'Ritmo', green: 'Verde', yellow: 'Amarillo', red: 'Rojo', liveSync: 'En Vivo', offlineMode: 'Sin Conexión', study: 'Estudio', join: 'Unirse', global: 'Global' },
  fr: { pad: 'Bloc', blackboard: 'Tableau Noir', codeLab: 'Labo Code', pmBoard: 'Tableau PM', tutorPrompter: 'Tuteur & Prompteur', meetingsShare: 'Réunions', split: 'Scinder', inviteQR: 'Inviter QR', movablePiP: 'PiP Mobile', cameraMic: 'Caméra & Micro', screenRecord: 'Enregistrer', worldClock: 'Horloge Mondiale', translate: 'Traduire', voice: 'Voix', pacing: 'Rythme', green: 'Vert', yellow: 'Jaune', red: 'Rouge', liveSync: 'Synchro', offlineMode: 'Hors Ligne', study: 'Étude', join: 'Rejoindre', global: 'Monde' },
  de: { pad: 'Notizen', blackboard: 'Tafel', codeLab: 'Code-Labor', pmBoard: 'Projektboard', tutorPrompter: 'Tutor & Prompter', meetingsShare: 'Meetings', split: 'Teilen', inviteQR: 'Einladen QR', movablePiP: 'PiP Fenster', cameraMic: 'Kamera & Mikro', screenRecord: 'Aufnahme', worldClock: 'Weltuhr', translate: 'Übersetzen', voice: 'Sprache', pacing: 'Tempo', green: 'Grün', yellow: 'Gelb', red: 'Rot', liveSync: 'Live-Sync', offlineMode: 'Offline', study: 'Lernen', join: 'Beitreten', global: 'Welt' },
  pt: { pad: 'Bloco', blackboard: 'Quadro Negro', codeLab: 'Lab Código', pmBoard: 'Quadro PM', tutorPrompter: 'Tutor & Prompter', meetingsShare: 'Reuniões', split: 'Dividir', inviteQR: 'Convidar QR', movablePiP: 'PiP Móvel', cameraMic: 'Câmera & Mic', screenRecord: 'Gravar Tela', worldClock: 'Relógio Mundial', translate: 'Traduzir', voice: 'Voz', pacing: 'Ritmo', green: 'Verde', yellow: 'Amarelo', red: 'Vermelho', liveSync: 'Ao Vivo', offlineMode: 'Offline', study: 'Estudo', join: 'Entrar', global: 'Global' },
  it: { pad: 'Blocco', blackboard: 'Lavagna', codeLab: 'Lab Codice', pmBoard: 'Bacheca', tutorPrompter: 'Tutor & Gobbo', meetingsShare: 'Riunioni', split: 'Dividi', inviteQR: 'Invita QR', movablePiP: 'PiP Mobile', cameraMic: 'Camera & Mic', screenRecord: 'Registra Schermo', worldClock: 'Orologio Mondiale', translate: 'Traduci', voice: 'Voce', pacing: 'Ritmo', green: 'Verde', yellow: 'Giallo', red: 'Rosso', liveSync: 'Live', offlineMode: 'Offline', study: 'Studio', join: 'Unisciti', global: 'Mondo' },
  nl: { pad: 'Notities', blackboard: 'Schoolbord', codeLab: 'Code Lab', pmBoard: 'Bord', tutorPrompter: 'Tutor & Prompter', meetingsShare: 'Meetings', split: 'Splitsen', inviteQR: 'Uitnodigen', movablePiP: 'PiP Venster', cameraMic: 'Camera & Mic', screenRecord: 'Schermopname', worldClock: 'Wereldklok', translate: 'Vertalen', voice: 'Stem', pacing: 'Tempo', green: 'Groen', yellow: 'Geel', red: 'Rood', liveSync: 'Live', offlineMode: 'Offline', study: 'Studie', join: 'Deelnemen', global: 'Wereld' },
  pl: { pad: 'Notatnik', blackboard: 'Tablica', codeLab: 'Lab Kodu', pmBoard: 'Tablica PM', tutorPrompter: 'Tutor i Prompter', meetingsShare: 'Spotkania', split: 'Podziel', inviteQR: 'Zaproś QR', movablePiP: 'PiP Okno', cameraMic: 'Kamera i Mic', screenRecord: 'Nagrywanie', worldClock: 'Zegar Świata', translate: 'Tłumacz', voice: 'Głos', pacing: 'Tempo', green: 'Zielony', yellow: 'Żółty', red: 'Czerwony', liveSync: 'Na Żywo', offlineMode: 'Offline', study: 'Nauka', join: 'Dołącz', global: 'Świat' },
  sv: { pad: 'Anteckning', blackboard: 'Svarta Tavlan', codeLab: 'Kodlabb', pmBoard: 'Tavla', tutorPrompter: 'Handledare', meetingsShare: 'Möten', split: 'Dela', inviteQR: 'Bjud in', movablePiP: 'PiP Fönster', cameraMic: 'Kamera & Mic', screenRecord: 'Spela in', worldClock: 'Världsklocka', translate: 'Översätt', voice: 'Röst', pacing: 'Tempo', green: 'Grön', yellow: 'Gul', red: 'Röd', liveSync: 'Live', offlineMode: 'Offline', study: 'Studera', join: 'Gå med', global: 'Värld' },
  no: { pad: 'Notat', blackboard: 'Tavle', codeLab: 'Kodelab', pmBoard: 'Tavle PM', tutorPrompter: 'Veileder', meetingsShare: 'Møter', split: 'Del', inviteQR: 'Inviter', movablePiP: 'PiP Vindu', cameraMic: 'Kamera & Mic', screenRecord: 'Skjermopptak', worldClock: 'Verdensklokke', translate: 'Oversett', voice: 'Stemme', pacing: 'Tempo', green: 'Grønn', yellow: 'Gul', red: 'Rød', liveSync: 'Live', offlineMode: 'Frakoblet', study: 'Studier', join: 'Bli med', global: 'Verden' },
  da: { pad: 'Noter', blackboard: 'Tavle', codeLab: 'Kodelab', pmBoard: 'Board', tutorPrompter: 'Tutor', meetingsShare: 'Møder', split: 'Opdel', inviteQR: 'Inviter', movablePiP: 'PiP Vindue', cameraMic: 'Kamera & Mic', screenRecord: 'Optag', worldClock: 'Verdensur', translate: 'Oversæt', voice: 'Stemme', pacing: 'Tempo', green: 'Grøn', yellow: 'Gul', red: 'Rød', liveSync: 'Live', offlineMode: 'Offline', study: 'Studie', join: 'Deltag', global: 'Verden' },
  fi: { pad: 'Muistio', blackboard: 'Liitutaulu', codeLab: 'Koodilabra', pmBoard: 'Taulu', tutorPrompter: 'Ohjaaja', meetingsShare: 'Kokoukset', split: 'Jaa', inviteQR: 'Kutsu QR', movablePiP: 'PiP Ikkuna', cameraMic: 'Kamera & Mic', screenRecord: 'Tallenna', worldClock: 'Maailmankello', translate: 'Käännä', voice: 'Ääni', pacing: 'Tahti', green: 'Vihreä', yellow: 'Keltainen', red: 'Punainen', liveSync: 'Live', offlineMode: 'Offline', study: 'Opiskelu', join: 'Liity', global: 'Maailma' },
  cs: { pad: 'Poznámky', blackboard: 'Tabule', codeLab: 'Kód Lab', pmBoard: 'Nástěnka', tutorPrompter: 'Lektor', meetingsShare: 'Schůzky', split: 'Rozdělit', inviteQR: 'Pozvat QR', movablePiP: 'PiP Okno', cameraMic: 'Kamera a Mic', screenRecord: 'Záznam', worldClock: 'Světový Čas', translate: 'Přeložit', voice: 'Hlas', pacing: 'Tempo', green: 'Zelená', yellow: 'Žlutá', red: 'Červená', liveSync: 'Živě', offlineMode: 'Offline', study: 'Studium', join: 'Připojit', global: 'Svět' },
  el: { pad: 'Σημειώσεις', blackboard: 'Πίνακας', codeLab: 'Κώδικας', pmBoard: 'Πίνακας PM', tutorPrompter: 'Καθηγητής', meetingsShare: 'Συναντήσεις', split: 'Διαίρεση', inviteQR: 'Πρόσκληση', movablePiP: 'PiP', cameraMic: 'Κάμερα & Mic', screenRecord: 'Εγγραφή', worldClock: 'Παγκόσμιο Ρολόι', translate: 'Μετάφραση', voice: 'Φωνή', pacing: 'Ρυθμός', green: 'Πράσινο', yellow: 'Κίτρινο', red: 'Κόκκινο', liveSync: 'Ζωντανά', offlineMode: 'Εκτός', study: 'Μελέτη', join: 'Συμμετοχή', global: 'Κόσμος' },
  tr: { pad: 'Notlar', blackboard: 'Kara Tahta', codeLab: 'Kod Lab', pmBoard: 'Pano', tutorPrompter: 'Eğitmen', meetingsShare: 'Toplantılar', split: 'Böl', inviteQR: 'Davet QR', movablePiP: 'PiP Pencere', cameraMic: 'Kamera & Mic', screenRecord: 'Ekran Kaydı', worldClock: 'Dünya Saati', translate: 'Çevir', voice: 'Ses', pacing: 'Hız', green: 'Yeşil', yellow: 'Sarı', red: 'Kırmızı', liveSync: 'Canlı', offlineMode: 'Çevrimdışı', study: 'Çalışma', join: 'Katıl', global: 'Küresel' },
  ru: { pad: 'Заметки', blackboard: 'Доска', codeLab: 'Код-лаб', pmBoard: 'Задачи', tutorPrompter: 'Тьютор', meetingsShare: 'Встречи', split: 'Разделить', inviteQR: 'Пригласить', movablePiP: 'PiP Окно', cameraMic: 'Камера и Мик', screenRecord: 'Запись', worldClock: 'Мировое Время', translate: 'Перевести', voice: 'Голос', pacing: 'Темп', green: 'Зелёный', yellow: 'Жёлтый', red: 'Красный', liveSync: 'Онлайн', offlineMode: 'Офлайн', study: 'Учёба', join: 'Войти', global: 'Мир' },
  uk: { pad: 'Нотатки', blackboard: 'Дошка', codeLab: 'Код-лаб', pmBoard: 'Завдання', tutorPrompter: 'Тьютор', meetingsShare: 'Зустрічі', split: 'Розділити', inviteQR: 'Запросити', movablePiP: 'PiP Вікно', cameraMic: 'Камера і Мік', screenRecord: 'Запис', worldClock: 'Світовий Час', translate: 'Перекласти', voice: 'Голос', pacing: 'Темп', green: 'Зелений', yellow: 'Жовтий', red: 'Червоний', liveSync: 'Наживо', offlineMode: 'Офлайн', study: 'Навчання', join: 'Увійти', global: 'Світ' },
  ar: { pad: 'المفكرة', blackboard: 'السبورة', codeLab: 'مختبر الكود', pmBoard: 'لوحة المهام', tutorPrompter: 'المعلم والملقن', meetingsShare: 'الاجتماعات', split: 'تقسيم', inviteQR: 'دعوة QR', movablePiP: 'نافذة PiP', cameraMic: 'كاميرا وميك', screenRecord: 'تسجيل الشاشة', worldClock: 'الساعة العالمية', translate: 'ترجمة', voice: 'الصوت', pacing: 'الوتيرة', green: 'أخضر', yellow: 'أصفر', red: 'أحمر', liveSync: 'مباشر', offlineMode: 'غير متصل', study: 'دراسة', join: 'انضمام', global: 'عالمي' },
  he: { pad: 'פנקס', blackboard: 'לוח', codeLab: 'מעבדת קוד', pmBoard: 'לוח משימות', tutorPrompter: 'מנחה וטלפרומפטר', meetingsShare: 'פגישות', split: 'פיצול', inviteQR: 'הזמנה', movablePiP: 'חלון PiP', cameraMic: 'מצלמה ומיק', screenRecord: 'הקלטת מסך', worldClock: 'שעון עולמי', translate: 'תרגום', voice: 'קול', pacing: 'קצב', green: 'ירוק', yellow: 'צהוב', red: 'אדום', liveSync: 'חי', offlineMode: 'לא מקוון', study: 'למידה', join: 'הצטרף', global: 'עולמי' },
  fa: { pad: 'یادداشت', blackboard: 'تخته سیاه', codeLab: 'آزمایشگاه کد', pmBoard: 'بورد کارها', tutorPrompter: 'مدرس و پرامپتر', meetingsShare: 'جلسات', split: 'دوقسمتی', inviteQR: 'دعوت QR', movablePiP: 'تصویر در تصویر', cameraMic: 'دوربین و میک', screenRecord: 'ضبط صفحه', worldClock: 'ساعت جهانی', translate: 'ترجمه', voice: 'صدا', pacing: 'سرعت', green: 'سبز', yellow: 'زرد', red: 'قرمز', liveSync: 'زنده', offlineMode: 'آفلاین', study: 'مطالعه', join: 'ورود', global: 'جهانی' },
  ur: { pad: 'نوٹس', blackboard: 'بلیک بورڈ', codeLab: 'کوڈ لیب', pmBoard: 'ٹاسک بورڈ', tutorPrompter: 'استاد اور پرومپٹر', meetingsShare: 'میٹنگز', split: 'تقسیم', inviteQR: 'دعوت QR', movablePiP: 'PiP ونڈو', cameraMic: 'کیمرہ اور مائیک', screenRecord: 'اسکرین ریکارڈ', worldClock: 'عالمی گھڑی', translate: 'ترجمہ', voice: 'آواز', pacing: 'رفتار', green: 'سبز', yellow: 'پیلا', red: 'سرخ', liveSync: 'لائیو', offlineMode: 'آف لائن', study: 'مطالعہ', join: 'شامل ہوں', global: 'عالمی' },
  hi: { pad: 'पैड', blackboard: 'ब्लैकबोर्ड', codeLab: 'कोड लैब', pmBoard: 'बोर्ड', tutorPrompter: 'ट्यूटर और प्रॉम्प्टर', meetingsShare: 'मीटिंग और शेयर', split: 'विभाजित', inviteQR: 'आमंत्रण QR', movablePiP: 'PiP विंडो', cameraMic: 'कैमरा और माइक', screenRecord: 'स्क्रीन रिकॉर्ड', worldClock: 'विश्व घड़ी', translate: 'अनुवाद', voice: 'आवाज़', pacing: 'गति', green: 'हरा', yellow: 'पीला', red: 'लाल', liveSync: 'लाइव', offlineMode: 'ऑफ़लाइन', study: 'अध्ययन', join: 'जुड़ें', global: 'वैश्विक' },
  bn: { pad: 'প্যাড', blackboard: 'ব্ল্যাকবোর্ড', codeLab: 'কোড ল্যাব', pmBoard: 'বোর্ড', tutorPrompter: 'টিউটর ও প্রম্পটার', meetingsShare: 'মিটিং', split: 'ভাগ', inviteQR: 'আমন্ত্রণ', movablePiP: 'PiP উইন্ডো', cameraMic: 'ক্যামেরা ও মাইক', screenRecord: 'স্ক্রিন রেকর্ড', worldClock: 'বিশ্ব ঘড়ি', translate: 'অনুবাদ', voice: 'ভয়েস', pacing: 'গতি', green: 'সবুজ', yellow: 'হলুদ', red: 'লাল', liveSync: 'লাইভ', offlineMode: 'অফলাইন', study: 'পড়া', join: 'যোগ দিন', global: 'বিশ্ব' },
  ta: { pad: 'குறிப்பு', blackboard: 'கரும்பலகை', codeLab: 'குறியீடு ஆய்வகம்', pmBoard: 'பலகை', tutorPrompter: 'ஆசிரியர்', meetingsShare: 'சந்திப்புகள்', split: 'பிரிவு', inviteQR: 'அழைப்பு', movablePiP: 'PiP சாளரம்', cameraMic: 'கேமரா & மைக்', screenRecord: 'திரை பதிவு', worldClock: 'உலக கடிகாரம்', translate: 'மொழிபெயர்', voice: 'குரல்', pacing: 'வேகம்', green: 'பச்சை', yellow: 'மஞ்சள்', red: 'சிவப்பு', liveSync: 'நேரலை', offlineMode: 'ஆஃப்லைன்', study: 'படிப்பு', join: 'இணை', global: 'உலகம்' },
  'zh-CN': { pad: '协作文档', blackboard: '黑板画布', codeLab: '代码实验室', pmBoard: '项目看板', tutorPrompter: '导师与提词器', meetingsShare: '会议与分享', split: '分屏', inviteQR: '二维码邀请', movablePiP: '悬浮画中画', cameraMic: '摄像头与麦克风', screenRecord: '屏幕录制', worldClock: '世界时钟', translate: '30语翻译', voice: '语音', pacing: '进度', green: '正常', yellow: '放慢', red: '求助', liveSync: '实时同步', offlineMode: '离线模式', study: '学习卡片', join: '加入', global: '全球' },
  ja: { pad: 'パッド', blackboard: '黒板', codeLab: 'コードラボ', pmBoard: 'ボード', tutorPrompter: '講師とプロンプター', meetingsShare: '会議と共有', split: '分割', inviteQR: 'QR招待', movablePiP: '移動PiP', cameraMic: 'カメラとマイク', screenRecord: '画面録画', worldClock: '世界時計', translate: '翻訳', voice: '音声', pacing: '進度', green: '順調', yellow: '少し待つ', red: 'ヘルプ', liveSync: '同期中', offlineMode: 'オフライン', study: '学習', join: '参加', global: '世界' },
  ko: { pad: '패드', blackboard: '칠판', codeLab: '코드 랩', pmBoard: '보드', tutorPrompter: '튜터 및 프롬프터', meetingsShare: '회의 및 공유', split: '분할', inviteQR: 'QR 초대', movablePiP: '이동 PiP', cameraMic: '카메라 및 마이크', screenRecord: '화면 녹화', worldClock: '세계 시계', translate: '번역', voice: '음성', pacing: '속도', green: '좋음', yellow: '천천히', red: '도움', liveSync: '실시간', offlineMode: '오프라인', study: '학습', join: '참여', global: '글로벌' },
  vi: { pad: 'Ghi chú', blackboard: 'Bảng đen', codeLab: 'Phòng Code', pmBoard: 'Bảng việc', tutorPrompter: 'Giảng viên', meetingsShare: 'Họp & Chia sẻ', split: 'Chia đôi', inviteQR: 'Mời QR', movablePiP: 'PiP Di động', cameraMic: 'Camera & Mic', screenRecord: 'Quay màn hình', worldClock: 'Đồng hồ Thế giới', translate: 'Dịch', voice: 'Giọng nói', pacing: 'Tiến độ', green: 'Xanh', yellow: 'Vàng', red: 'Đỏ', liveSync: 'Trực tiếp', offlineMode: 'Ngoại tuyến', study: 'Học tập', join: 'Tham gia', global: 'Toàn cầu' },
  th: { pad: 'แผ่นบันทึก', blackboard: 'กระดานดำ', codeLab: 'แล็บโค้ด', pmBoard: 'บอร์ดงาน', tutorPrompter: 'ผู้สอน', meetingsShare: 'ประชุมและแชร์', split: 'แบ่งหน้าจอ', inviteQR: 'เชิญ QR', movablePiP: 'PiP ลอยตัว', cameraMic: 'กล้องและไมค์', screenRecord: 'บันทึกหน้าจอ', worldClock: 'นาฬิกาโลก', translate: 'แปลภาษา', voice: 'เสียง', pacing: 'จังหวะ', green: 'เขียว', yellow: 'เหลือง', red: 'แดง', liveSync: 'สด', offlineMode: 'ออฟไลน์', study: 'ทบทวน', join: 'เข้าร่วม', global: 'โลก' },
  sw: { pad: 'Daftari', blackboard: 'Ubao Mweusi', codeLab: 'Maabara ya Msimbo', pmBoard: 'Bodi ya Kazi', tutorPrompter: 'Mwalimu na Mwongozo', meetingsShare: 'Mikutano', split: 'Gawanya', inviteQR: 'Alika QR', movablePiP: 'PiP Inayohamishika', cameraMic: 'Kamera na Maiki', screenRecord: 'Rekodi Skrini', worldClock: 'Saa ya Dunia', translate: 'Tafsiri', voice: 'Sauti', pacing: 'Kasi', green: 'Kijani', yellow: 'Njano', red: 'Nyekundu', liveSync: 'Mubashara', offlineMode: 'Nje ya Mtandao', study: 'Masomo', join: 'Jiunge', global: 'Dunia' },
};

export function getLanguageMeta(code: string): LanguageMeta {
  return SUPPORTED_LANGUAGES.find((l) => l.code === code) ?? SUPPORTED_LANGUAGES[0];
}

export function t(langCode: string, key: UIMessageKey): string {
  return UI_TRANSLATIONS[langCode]?.[key] ?? BASE_EN[key];
}

const PHRASE_GLOSSARY: Record<string, Record<string, string>> = {
  es: { welcome: 'Bienvenidos', exercise: 'Ejercicio', agenda: 'Agenda', attendance: 'Asistencia', summary: 'Resumen', error: 'Error', python: 'Python', sql: 'SQL', workshop: 'Taller', notes: 'Notas', review: 'Revisión', team: 'Equipo', question: 'Pregunta', solution: 'Solución' },
  fr: { welcome: 'Bienvenue', exercise: 'Exercice', agenda: 'Ordre du jour', attendance: 'Présence', summary: 'Résumé', error: 'Erreur', workshop: 'Atelier', notes: 'Notes', review: 'Révision', team: 'Équipe', question: 'Question', solution: 'Solution' },
  de: { welcome: 'Willkommen', exercise: 'Übung', agenda: 'Tagesordnung', attendance: 'Anwesenheit', summary: 'Zusammenfassung', error: 'Fehler', workshop: 'Workshop', notes: 'Notizen', review: 'Bewertung', team: 'Team', question: 'Frage', solution: 'Lösung' },
  pt: { welcome: 'Bem-vindos', exercise: 'Exercício', agenda: 'Agenda', attendance: 'Presença', summary: 'Resumo', error: 'Erro', workshop: 'Oficina', notes: 'Notas', review: 'Revisão', team: 'Equipe', question: 'Pergunta', solution: 'Solução' },
  it: { welcome: 'Benvenuti', exercise: 'Esercizio', agenda: 'Programma', attendance: 'Presenze', summary: 'Riepilogo', error: 'Errore', workshop: 'Laboratorio', notes: 'Note', review: 'Revisione', team: 'Team', question: 'Domanda', solution: 'Soluzione' },
  ar: { welcome: 'أهلاً بكم', exercise: 'تمرين', agenda: 'جدول الأعمال', attendance: 'الحضور', summary: 'ملخص', error: 'خطأ', workshop: 'ورشة عمل', notes: 'ملاحظات', review: 'مراجعة', team: 'فريق', question: 'سؤال', solution: 'حل' },
  'zh-CN': { welcome: '欢迎', exercise: '练习', agenda: '议程', attendance: '签到', summary: '总结', error: '错误', workshop: '工作坊', notes: '笔记', review: '评审', team: '团队', question: '问题', solution: '解决方案' },
  ja: { welcome: 'ようこそ', exercise: '演習', agenda: 'アジェンダ', attendance: '出席', summary: '要約', error: 'エラー', workshop: 'ワークショップ', notes: 'ノート', review: 'レビュー', team: 'チーム', question: '質問', solution: '解決策' },
  ko: { welcome: '환영합니다', exercise: '실습', agenda: '안건', attendance: '출석', summary: '요약', error: '오류', workshop: '워크숍', notes: '노트', review: '리뷰', team: '팀', question: '질문', solution: '해결책' },
  hi: { welcome: 'स्वागत है', exercise: 'अभ्यास', agenda: 'कार्यसूची', attendance: 'उपस्थिति', summary: 'सारांश', error: 'त्रुटि', workshop: 'कार्यशाला', notes: 'नोट्स', review: 'समीक्षा', team: 'टीम', question: 'प्रश्न', solution: 'समाधान' },
  sw: { welcome: 'Karibu', exercise: 'Zoezi', agenda: 'Ajenda', attendance: 'Mahudhurio', summary: 'Muhtasari', error: 'Hitilafu', workshop: 'Warsha', notes: 'Maelezo', review: 'Ukaguzi', team: 'Timu', question: 'Swali', solution: 'Suluhisho' },
};

/**
 * Instant offline glossary & structured fallback translation across all 30 supported languages.
 * Used when offline or when no external translation API endpoint is reachable.
 */
export function translateTextOffline(text: string, targetLang: string): { translated: string; mode: 'local-glossary' } {
  const meta = getLanguageMeta(targetLang);
  if (meta.code === 'en' || !text.trim()) {
    return { translated: text, mode: 'local-glossary' };
  }
  const dict = PHRASE_GLOSSARY[meta.code];
  let out = text;
  if (dict) {
    for (const [enWord, localized] of Object.entries(dict)) {
      const rx = new RegExp(`\\b${enWord}\\b`, 'gi');
      out = out.replace(rx, localized);
    }
  }
  const header = `[${meta.nativeName}] `;
  return {
    translated: out === text ? `${header}${text}` : `${header}${out}`,
    mode: 'local-glossary',
  };
}
