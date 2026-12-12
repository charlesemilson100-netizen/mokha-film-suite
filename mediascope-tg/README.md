# МЕДИАСКОП — Telegram Mini App

Киношкола **МЕДИАСКОП**: студенческое видео-приложение и админ-CMS полностью на **Telegram Serverless** (хостинг + SQLite + Bot API). Без Vercel / Neon / внешних платформ.

## Возможности

- Студенческий UI в стиле Prime Video + liquid glass (iOS-like), бренд из официального логотипа
- Публичные / приватные видео, группы, коды студента, личная полка
- Плеер (skip, главы, progress), лайки, комментарии
- Скачивание **только для verified students**
- Баннеры, stories, акции, курсы, уведомления, Add to Home Screen
- Онбординг-тур для новых пользователей
- Админ Mini App: полный CMS + тема/layout/тексты/модули + **подключение Bot API token**

## Стек

| Слой | Технология |
|------|------------|
| Frontend | Vite + React, `Telegram.WebApp` |
| Backend | `tgcloud/` endpoints, handlers, tasks |
| DB | SQLite через `sdk/db` |
| Hosting | `https://app<id>.tgcloud.ai/` |

## Локальный preview (без Telegram)

```bash
cd mediascope-tg
npm install
npm run dev
```

Откройте Vite URL в браузере — работает **mock API** (localStorage). Demo-код студента: `MEDIA2026`. В профиле можно переключать роли guest / student / admin.

## Деплой в Telegram Serverless

1. Создайте бота в [@BotFather](https://t.me/BotFather)
2. Включите **Serverless** у бота
3. В корне проекта:

```bash
npm run build
npx tgcloud login          # если ещё не залогинены
npx tgcloud init           # привязка к боту (если нужно)
npx tgcloud push
npx tgcloud migrate
```

4. URL из `push` (`https://app….tgcloud.ai/`) укажите как Mini App URL в BotFather
5. Первый админ: сохраните setting `admin_telegram_ids` (JSON-массив ваших Telegram user id) через админку / migrate seed, либо повысьте себя через `adminSetUserRole` после временного seed

## Структура

```
mediascope-tg/
  src/                 # Mini App UI
  tgcloud/
    schema.js
    endpoints/
    handlers/
    lib/
    tasks/
  tgcloud.jsonc
```

## Yandex Disk

Админ вставляет публичную ссылку на файл. Endpoint `resolvePlayback` / `getDownloadUrl` резолвит временный URL через официальный public download API. Официального iframe-плеера у Disk нет — встроен кастомный HTML5-плеер.
