import {
  DEFAULT_THEME,
  DEFAULT_FEATURES,
  DEFAULT_LAYOUT,
  DEFAULT_COPY,
  DEFAULT_TOUR,
} from './defaults.js';

const STORE_KEY = 'mediascope_mock_v2';

function load() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    /* ignore */
  }
  return seed();
}

function save(state) {
  localStorage.setItem(STORE_KEY, JSON.stringify(state));
}

function seed() {
  const state = {
    user: {
      id: 1,
      telegramId: 1001,
      firstName: 'Demo',
      lastName: 'User',
      username: 'demo',
      photoUrl: '',
      role: 'admin',
      onboardingCompleted: false,
    },
    theme: { ...DEFAULT_THEME },
    features: { ...DEFAULT_FEATURES },
    layout: structuredClone(DEFAULT_LAYOUT),
    copy: { ...DEFAULT_COPY },
    player: {
      skipSeconds: 10,
      autoplayMuted: false,
      showChapters: true,
      brandedChrome: true,
    },
    bot: {
      welcomeText: 'Добро пожаловать в МЕДИАСКОП!',
      helpText: '/start /help',
      menuButtonLabel: 'Открыть МЕДИАСКОП',
      notifyTemplate: '{title}\n\n{body}',
    },
    tourSteps: DEFAULT_TOUR.map((t, i) => ({ ...t, sortOrder: i, active: true })),
    videos: [
      {
        id: 1,
        title: 'Введение в режиссуру',
        description: 'Первый урок киношколы МЕДИАСКОП — публичный демо-ролик.',
        coverUrl: 'https://picsum.photos/seed/mediascope1/800/1200',
        yandexPublicUrl: 'https://disk.yandex.ru/i/demo-public',
        visibility: 'public',
        durationSec: 186,
        sortOrder: 0,
        published: true,
        allowDownload: true,
        likesCount: 12,
        chapters: [
          { title: 'Старт', startSec: 0 },
          { title: 'Кадр', startSec: 45 },
          { title: 'Свет', startSec: 120 },
        ],
      },
      {
        id: 2,
        title: 'Монтаж: практика',
        description: 'Приватный урок только для студентов.',
        coverUrl: 'https://picsum.photos/seed/mediascope2/800/1200',
        yandexPublicUrl: 'https://disk.yandex.ru/i/demo-private',
        visibility: 'private',
        durationSec: 420,
        sortOrder: 1,
        published: true,
        allowDownload: true,
        likesCount: 4,
        chapters: [],
      },
      {
        id: 3,
        title: 'Работа с актёром',
        description: 'Мастер-класс на площадке.',
        coverUrl: 'https://picsum.photos/seed/mediascope3/800/1200',
        yandexPublicUrl: 'https://disk.yandex.ru/i/demo-3',
        visibility: 'public',
        durationSec: 300,
        sortOrder: 2,
        published: true,
        allowDownload: false,
        likesCount: 8,
        chapters: [],
      },
    ],
    likes: {},
    comments: [
      {
        id: 1,
        videoId: 1,
        userId: 1,
        body: 'Отличный старт курса!',
        deleted: false,
        createdAt: new Date().toISOString(),
      },
    ],
    progress: {},
    groups: [{ id: 1, name: 'Группа А', description: 'Основной поток' }],
    codes: [
      {
        id: 1,
        code: 'MEDIA2026',
        maxUses: 0,
        uses: 0,
        groupId: 1,
        active: true,
      },
    ],
    groupMembers: [],
    userVideos: [{ id: 1, userId: 1, videoId: 2 }],
    banners: [
      {
        id: 1,
        title: 'Новый сезон МЕДИАСКОП',
        subtitle: 'Курсы для детей и взрослых',
        imageUrl: 'https://picsum.photos/seed/mediascope-banner/1200/700',
        ctaLabel: 'Смотреть',
        ctaUrl: '',
        sortOrder: 0,
        active: true,
      },
    ],
    stories: [
      {
        id: 1,
        title: 'Backstage',
        mediaUrl: 'https://picsum.photos/seed/mediascope-s1/400/400',
        mediaType: 'image',
        sortOrder: 0,
        active: true,
      },
      {
        id: 2,
        title: 'Кастинг',
        mediaUrl: 'https://picsum.photos/seed/mediascope-s2/400/400',
        mediaType: 'image',
        sortOrder: 1,
        active: true,
      },
    ],
    promotions: [
      {
        id: 1,
        title: 'Скидка на курс режиссуры',
        body: 'Только в этом месяце для студентов школы.',
        imageUrl: 'https://picsum.photos/seed/mediascope-promo/800/500',
        ctaLabel: 'Подробнее',
        active: true,
        sortOrder: 0,
      },
    ],
    courses: [
      {
        id: 1,
        title: 'Режиссура с нуля',
        description: '12 недель практики',
        coverUrl: 'https://picsum.photos/seed/mediascope-course/800/500',
        ctaLabel: 'Записаться',
        active: true,
        sortOrder: 0,
      },
    ],
    notifications: [
      {
        id: 1,
        title: 'Добро пожаловать!',
        body: 'Ваша библиотека МЕДИАСКОП готова.',
        audience: 'all',
        createdAt: new Date().toISOString(),
      },
    ],
    notificationReads: [],
    users: [],
    botConnection: null,
    nextId: 100,
  };
  state.users = [state.user];
  save(state);
  return state;
}

function nid(state) {
  state.nextId += 1;
  return state.nextId;
}

function canWatch(state, video) {
  if (!video?.published) return false;
  if (state.user.role === 'admin') return true;
  if (video.visibility === 'public') return true;
  if (state.user.role !== 'student' && state.user.role !== 'admin') return false;
  if (state.userVideos.some((uv) => uv.userId === state.user.id && uv.videoId === video.id)) {
    return true;
  }
  const myGroups = state.groupMembers
    .filter((g) => g.userId === state.user.id)
    .map((g) => g.groupId);
  // demo: private videos visible to students
  return myGroups.length > 0 || state.user.role === 'student';
}

function canDownload(state, video) {
  if (!video.allowDownload) return false;
  if (!(state.user.role === 'student' || state.user.role === 'admin')) return false;
  return canWatch(state, video);
}

function summarize(v) {
  return {
    id: v.id,
    title: v.title,
    description: v.description,
    coverUrl: v.coverUrl,
    visibility: v.visibility,
    durationSec: v.durationSec,
    sortOrder: v.sortOrder,
    allowDownload: v.allowDownload,
    likesCount: v.likesCount || 0,
  };
}

function fail(message, code) {
  const e = new Error(message);
  e.code = code;
  throw e;
}

export async function mockCall(name, input = {}) {
  await delay(180);
  const state = load();
  if (!state.users.find((u) => u.id === state.user.id)) {
    state.users = [state.user];
  }

  switch (name) {
    case 'getAppConfig':
      return {
        user: state.user,
        theme: state.theme,
        features: state.features,
        layout: state.layout,
        copy: state.copy,
        player: state.player,
        tourSteps: state.tourSteps,
        botPublic: { menuButtonLabel: state.bot.menuButtonLabel },
      };

    case 'getProfile':
      return {
        user: state.user,
        groups: state.groups.filter((g) =>
          state.groupMembers.some((m) => m.groupId === g.id && m.userId === state.user.id),
        ),
      };

    case 'completeOnboarding':
      state.user.onboardingCompleted = true;
      save(state);
      return { user: state.user };

    case 'redeemCode': {
      const code = String(input.code || '')
        .trim()
        .toUpperCase();
      const row = state.codes.find((c) => c.code === code && c.active);
      if (!row) fail('Код не найден', 'INVALID_CODE');
      if (state.user.role !== 'admin') state.user.role = 'student';
      if (row.groupId) {
        if (
          !state.groupMembers.find(
            (m) => m.userId === state.user.id && m.groupId === row.groupId,
          )
        ) {
          state.groupMembers.push({
            id: nid(state),
            userId: state.user.id,
            groupId: row.groupId,
          });
        }
      }
      row.uses += 1;
      save(state);
      return { user: state.user, ok: true };
    }

    case 'getHome': {
      const visible = state.videos.filter((v) => canWatch(state, v)).map(summarize);
      const myIds = state.userVideos
        .filter((uv) => uv.userId === state.user.id)
        .map((uv) => uv.videoId);
      return {
        user: state.user,
        banners: state.features.banners ? state.banners.filter((b) => b.active) : [],
        stories: state.features.stories ? state.stories.filter((s) => s.active) : [],
        promotions: state.features.promotions
          ? state.promotions.filter((p) => p.active)
          : [],
        courses: state.features.courses ? state.courses.filter((c) => c.active) : [],
        shelves: {
          continue: visible
            .filter((v) => (state.progress[v.id] || 0) > 5)
            .map((v) => ({ ...v, positionSec: state.progress[v.id] })),
          public: visible.filter((v) => v.visibility === 'public'),
          my_videos: visible.filter(
            (v) => myIds.includes(v.id) || v.visibility === 'private',
          ),
        },
      };
    }

    case 'listVideos': {
      const q = String(input.q || '')
        .trim()
        .toLowerCase();
      let list = state.videos.filter((v) => canWatch(state, v)).map(summarize);
      if (q) list = list.filter((v) => `${v.title} ${v.description}`.toLowerCase().includes(q));
      return { videos: list };
    }

    case 'getVideo': {
      const video = state.videos.find((v) => v.id === Number(input.id));
      if (!video || !canWatch(state, video)) fail('Видео недоступно', 'NOT_FOUND');
      const liked = !!state.likes[`${state.user.id}:${video.id}`];
      const comments = state.comments
        .filter((c) => c.videoId === video.id && !c.deleted)
        .map((c) => ({
          ...c,
          author: { id: state.user.id, firstName: state.user.firstName },
          mine: c.userId === state.user.id,
        }));
      return {
        user: state.user,
        video: {
          ...summarize(video),
          chapters: video.chapters || [],
          liked,
          canDownload: canDownload(state, video),
          positionSec: state.progress[video.id] || 0,
        },
        comments,
      };
    }

    case 'resolvePlayback': {
      const video = state.videos.find((v) => v.id === Number(input.id));
      if (!video || !canWatch(state, video)) fail('Видео недоступно', 'NOT_FOUND');
      // Demo stream for local preview — production uses Yandex resolve
      return {
        url: 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4',
        kind: 'direct',
      };
    }

    case 'getDownloadUrl': {
      if (!state.features.downloads) fail('Скачивание отключено', 'FEATURE_OFF');
      const video = state.videos.find((v) => v.id === Number(input.id));
      if (!video) fail('Не найдено', 'NOT_FOUND');
      if (!canDownload(state, video)) {
        fail('Скачивание только для студентов школы', 'STUDENT_ONLY');
      }
      return {
        url: 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4',
        title: video.title,
      };
    }

    case 'saveProgress':
      state.progress[Number(input.videoId)] = Math.max(0, Number(input.positionSec) || 0);
      save(state);
      return { ok: true, positionSec: state.progress[Number(input.videoId)] };

    case 'toggleLike': {
      if (!state.features.likes) fail('Лайки отключены', 'FEATURE_OFF');
      const video = state.videos.find((v) => v.id === Number(input.videoId));
      if (!video || !canWatch(state, video)) fail('Видео недоступно', 'NOT_FOUND');
      const key = `${state.user.id}:${video.id}`;
      let liked;
      if (state.likes[key]) {
        delete state.likes[key];
        video.likesCount = Math.max(0, (video.likesCount || 0) - 1);
        liked = false;
      } else {
        state.likes[key] = true;
        video.likesCount = (video.likesCount || 0) + 1;
        liked = true;
      }
      save(state);
      return { liked, likesCount: video.likesCount };
    }

    case 'addComment': {
      if (!state.features.comments) fail('Комментарии отключены', 'FEATURE_OFF');
      const body = String(input.body || '').trim();
      if (!body) fail('Пустой комментарий', 'EMPTY');
      const comment = {
        id: nid(state),
        videoId: Number(input.videoId),
        userId: state.user.id,
        body,
        deleted: false,
        createdAt: new Date().toISOString(),
        author: { id: state.user.id, firstName: state.user.firstName },
        mine: true,
      };
      state.comments.push(comment);
      save(state);
      return { comment };
    }

    case 'deleteOwnComment': {
      const c = state.comments.find((x) => x.id === Number(input.id));
      if (c) c.deleted = true;
      save(state);
      return { ok: true };
    }

    case 'listNotifications':
      return {
        notifications: state.notifications.map((n) => ({
          ...n,
          read: state.notificationReads.includes(n.id),
        })),
      };

    case 'markNotificationRead':
      if (!state.notificationReads.includes(Number(input.id))) {
        state.notificationReads.push(Number(input.id));
        save(state);
      }
      return { ok: true };

    case 'adminListAll':
      assertAdmin(state);
      return {
        videos: state.videos,
        users: state.users,
        groups: state.groups,
        codes: state.codes,
        banners: state.banners,
        stories: state.stories,
        promotions: state.promotions,
        courses: state.courses,
        comments: state.comments.filter((c) => !c.deleted),
        notifications: state.notifications,
      };

    case 'adminSaveVideo': {
      assertAdmin(state);
      if (input.id) {
        const idx = state.videos.findIndex((v) => v.id === Number(input.id));
        state.videos[idx] = { ...state.videos[idx], ...input, id: Number(input.id) };
        save(state);
        return { video: state.videos[idx] };
      }
      const video = {
        likesCount: 0,
        published: true,
        allowDownload: true,
        chapters: [],
        ...input,
        id: nid(state),
      };
      state.videos.push(video);
      save(state);
      return { video };
    }

    case 'adminDeleteVideo': {
      assertAdmin(state);
      const v = state.videos.find((x) => x.id === Number(input.id));
      if (v) v.published = false;
      save(state);
      return { ok: true };
    }

    case 'adminUpdateConfig': {
      assertAdmin(state);
      if (input.section === 'tour') {
        state.tourSteps = (input.value || []).map((s, i) => ({
          ...s,
          id: s.id || i + 1,
          sortOrder: i,
        }));
      } else if (input.section) {
        state[input.section] = input.value;
      }
      save(state);
      return {
        config: {
          theme: state.theme,
          features: state.features,
          layout: state.layout,
          copy: state.copy,
          player: state.player,
          bot: state.bot,
          tourSteps: state.tourSteps,
        },
      };
    }

    case 'adminSaveEntity': {
      assertAdmin(state);
      const key = plural(input.type);
      const list = state[key];
      if (!list) fail('Unknown type', 'VALIDATION');
      if (input.data?.id) {
        const idx = list.findIndex((x) => x.id === Number(input.data.id));
        list[idx] = { ...list[idx], ...input.data };
        save(state);
        return { row: list[idx] };
      }
      const row = { ...input.data, id: nid(state) };
      if (input.type === 'code' && row.code) row.code = String(row.code).toUpperCase();
      list.push(row);
      save(state);
      return { row };
    }

    case 'adminDeleteEntity': {
      assertAdmin(state);
      const key = plural(input.type);
      state[key] = (state[key] || []).filter((x) => x.id !== Number(input.id));
      save(state);
      return { ok: true };
    }

    case 'adminSetUserRole': {
      assertAdmin(state);
      const u = state.users.find((x) => x.id === Number(input.userId));
      if (u) u.role = input.role;
      if (state.user.id === Number(input.userId)) state.user.role = input.role;
      save(state);
      return { user: u };
    }

    case 'adminAddGroupMember': {
      assertAdmin(state);
      state.groupMembers.push({
        id: nid(state),
        groupId: Number(input.groupId),
        userId: Number(input.userId),
      });
      save(state);
      return { ok: true };
    }

    case 'connectBot': {
      assertAdmin(state);
      const token = String(input.token || '');
      if (!/^\d+:[A-Za-z0-9_-]+$/.test(token)) fail('Некорректный Bot API token', 'INVALID_TOKEN');
      state.botConnection = {
        id: 1,
        username: 'mediascope_demo_bot',
        firstName: 'Mediaskop',
        connectedAt: Date.now(),
        // token intentionally not stored in returned payload; mock keeps flag only
        _hasToken: true,
      };
      save(state);
      return {
        connected: true,
        bot: {
          id: 1,
          username: 'mediascope_demo_bot',
          firstName: 'Mediaskop',
        },
      };
    }

    case 'getIntegrationStatus':
      assertAdmin(state);
      return {
        bot: {
          connected: !!state.botConnection?._hasToken,
          username: state.botConnection?.username || null,
          id: state.botConnection?.id || null,
          firstName: state.botConnection?.firstName || null,
          connectedAt: state.botConnection?.connectedAt || null,
        },
        botConfig: state.bot,
      };

    case 'disconnectBot':
      assertAdmin(state);
      state.botConnection = null;
      save(state);
      return { connected: false };

    case 'sendNotification': {
      assertAdmin(state);
      const n = {
        id: nid(state),
        title: input.title,
        body: input.body,
        audience: input.audience || 'all',
        createdAt: new Date().toISOString(),
      };
      state.notifications.unshift(n);
      save(state);
      return { notification: n };
    }

    default:
      fail(`Unknown endpoint: ${name}`, 'NOT_IMPLEMENTED');
  }
}

function plural(type) {
  return (
    {
      group: 'groups',
      code: 'codes',
      banner: 'banners',
      story: 'stories',
      promotion: 'promotions',
      course: 'courses',
    }[type] || null
  );
}

function assertAdmin(state) {
  if (state.user.role !== 'admin') fail('Admin only', 'ADMIN_ONLY');
}

function delay(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

/** Demo helper: switch local role without Telegram */
export function mockSetRole(role) {
  const state = load();
  state.user.role = role;
  save(state);
}

export function mockReset() {
  localStorage.removeItem(STORE_KEY);
}
