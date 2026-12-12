/** Default app config — Mediaskop brand from official logo */

export const DEFAULT_THEME = {
  bg: '#050505',
  accentGold: '#F5C518',
  accentMagenta: '#FF2D95',
  accentCyan: '#00E5C8',
  accentOrange: '#FF8A3D',
  text: '#FFFFFF',
  textMuted: 'rgba(255,255,255,0.72)',
  outline: 'rgba(255,255,255,0.85)',
  glassFill: 'rgba(255,255,255,0.10)',
  glassBorder: 'rgba(255,255,255,0.18)',
  blurPx: 24,
  radiusPx: 22,
  gradient: 'linear-gradient(135deg, #FF2D95, #FF8A3D, #F5C518, #00E5C8)',
  logoUrl: '', // empty = shipped asset
  splashMode: 'camera-sweep',
  fontDisplay: 'Manrope',
  fontBody: 'Manrope',
};

export const DEFAULT_FEATURES = {
  stories: true,
  banners: true,
  courses: true,
  promotions: true,
  tour: true,
  homeScreenCta: true,
  redeemCode: true,
  publicCatalog: true,
  likes: true,
  comments: true,
  downloads: true,
};

export const DEFAULT_LAYOUT = {
  heroMode: 'banner',
  navTabs: ['home', 'catalog', 'courses', 'profile'],
  homeRows: [
    { id: 'continue', type: 'continue', title: 'Продолжить просмотр', visible: true },
    { id: 'public', type: 'public', title: 'Публичная библиотека', visible: true },
    { id: 'my', type: 'my_videos', title: 'Мои видео', visible: true },
    { id: 'courses', type: 'courses', title: 'Курсы', visible: true },
    { id: 'promos', type: 'promotions', title: 'Акции', visible: true },
  ],
};

export const DEFAULT_COPY = {
  appName: 'МЕДИАСКОП',
  schoolName: 'КИНОШКОЛА МЕДИАСКОП',
  tagline: 'Для детей и взрослых',
  welcomeTitle: 'Добро пожаловать в МЕДИАСКОП',
  welcomeBody: 'Смотрите уроки и фильмы школы прямо в Telegram.',
  redeemCta: 'Ввести код студента',
  redeemHint: 'Код выдаёт школа — он открывает личную библиотеку.',
  downloadLocked: 'Скачивание доступно только студентам школы',
  emptyCatalog: 'Пока нет видео',
  emptyComments: 'Комментариев пока нет — будьте первым',
  likeLabel: 'Нравится',
  commentLabel: 'Комментарии',
  downloadLabel: 'Скачать',
  addHomeLabel: 'На экран «Домой»',
  guestBadge: 'Гость',
  studentBadge: 'Студент',
  adminBadge: 'Админ',
};

export const DEFAULT_PLAYER = {
  skipSeconds: 10,
  autoplayMuted: false,
  showChapters: true,
  brandedChrome: true,
};

export const DEFAULT_BOT = {
  welcomeText:
    '🎬 Добро пожаловать в Киношколу МЕДИАСКОП!\n\nОткройте мини-приложение, чтобы смотреть уроки и фильмы.',
  helpText: 'Команды:\n/start — открыть приложение\n/help — помощь',
  menuButtonLabel: 'Открыть МЕДИАСКОП',
  notifyTemplate: '{title}\n\n{body}',
};

export const DEFAULT_TOUR = [
  {
    title: 'Добро пожаловать в МЕДИАСКОП',
    body: 'Киношкола для детей и взрослых — смотрите курсы и фильмы в одном приложении.',
    ctaLabel: 'Далее',
    sortOrder: 0,
  },
  {
    title: 'Смотрите видео',
    body: 'Публичная библиотека доступна сразу. Листайте полки как в премиум-кинотеатре.',
    ctaLabel: 'Далее',
    sortOrder: 1,
  },
  {
    title: 'Доступ студента',
    body: 'Введите школьный код — откроются приватные уроки и ваша личная полка.',
    ctaLabel: 'Далее',
    sortOrder: 2,
  },
  {
    title: 'Мои видео',
    body: 'Школа может назначить вам видео по группе или лично.',
    ctaLabel: 'Далее',
    sortOrder: 3,
  },
  {
    title: 'Истории и акции',
    body: 'Смотрите stories, баннеры и курсы прямо в приложении.',
    ctaLabel: 'Далее',
    sortOrder: 4,
  },
  {
    title: 'На экран «Домой»',
    body: 'Добавьте МЕДИАСКОП на домашний экран — быстрый вход через Telegram.',
    ctaLabel: 'Готово',
    sortOrder: 5,
  },
];
