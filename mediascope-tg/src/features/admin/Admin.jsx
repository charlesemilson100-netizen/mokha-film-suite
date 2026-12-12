import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BrandLoader } from '../../components/brand/SplashScreen.jsx';
import {
  GlassButton,
  GlassInput,
  GlassPanel,
  GlassTextarea,
} from '../../components/glass/Glass.jsx';
import { apiCall } from '../../lib/api.js';
import { useApp } from '../../lib/AppContext.jsx';
import './admin.css';

const SECTIONS = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'videos', label: 'Видео' },
  { id: 'users', label: 'Студенты' },
  { id: 'groups', label: 'Группы' },
  { id: 'codes', label: 'Коды' },
  { id: 'banners', label: 'Баннеры' },
  { id: 'stories', label: 'Stories' },
  { id: 'promotions', label: 'Акции' },
  { id: 'courses', label: 'Курсы' },
  { id: 'layout', label: 'Главная' },
  { id: 'appearance', label: 'Оформление' },
  { id: 'copy', label: 'Тексты' },
  { id: 'tour', label: 'Тур' },
  { id: 'features', label: 'Модули' },
  { id: 'player', label: 'Плеер' },
  { id: 'notifications', label: 'Пуши' },
  { id: 'integrations', label: 'Bot API' },
];

export function Admin() {
  const { user, refreshConfig } = useApp();
  const [section, setSection] = useState('dashboard');
  const [data, setData] = useState(null);
  const [config, setConfig] = useState(null);
  const [integration, setIntegration] = useState(null);
  const [msg, setMsg] = useState('');
  const [videoForm, setVideoForm] = useState({
    title: '',
    description: '',
    coverUrl: '',
    yandexPublicUrl: '',
    visibility: 'public',
    allowDownload: true,
  });
  const [botToken, setBotToken] = useState('');
  const [notif, setNotif] = useState({ title: '', body: '' });

  async function reload() {
    const [all, cfg, integ] = await Promise.all([
      apiCall('adminListAll'),
      apiCall('getAppConfig'),
      apiCall('getIntegrationStatus').catch(() => null),
    ]);
    setData(all);
    setConfig({
      theme: cfg.theme,
      features: cfg.features,
      layout: cfg.layout,
      copy: cfg.copy,
      player: cfg.player,
      tourSteps: cfg.tourSteps,
    });
    setIntegration(integ);
  }

  useEffect(() => {
    if (user?.role === 'admin') reload().catch((e) => setMsg(e.message));
  }, [user?.role]);

  if (user?.role !== 'admin') {
    return (
      <div className="page">
        <p>Нужны права администратора.</p>
        <Link to="/">На главную</Link>
      </div>
    );
  }

  if (!data || !config) return <BrandLoader label="Админ-панель…" />;

  async function saveConfig(sectionName, value) {
    await apiCall('adminUpdateConfig', { section: sectionName, value });
    setMsg('Сохранено');
    await refreshConfig();
    await reload();
  }

  return (
    <div className="admin-shell">
      <aside className="admin-nav glass-panel">
        <div className="admin-brand">МЕДИАСКОП Admin</div>
        {SECTIONS.map((s) => (
          <button
            key={s.id}
            type="button"
            className={section === s.id ? 'on' : ''}
            onClick={() => setSection(s.id)}
          >
            {s.label}
          </button>
        ))}
        <Link to="/" className="admin-back">
          ← В приложение
        </Link>
      </aside>

      <main className="admin-main">
        {msg ? <div className="admin-toast">{msg}</div> : null}

        {section === 'dashboard' ? (
          <div className="admin-grid">
            <Stat label="Видео" value={data.videos.length} />
            <Stat label="Пользователи" value={data.users.length} />
            <Stat label="Группы" value={data.groups.length} />
            <Stat label="Коды" value={data.codes.length} />
            <Stat
              label="Bot"
              value={integration?.bot?.connected ? `@${integration.bot.username}` : 'не подключён'}
            />
          </div>
        ) : null}

        {section === 'videos' ? (
          <div className="stack-lg">
            <GlassPanel className="admin-card stack">
              <h2>Добавить / обновить видео</h2>
              <GlassInput
                placeholder="Название"
                value={videoForm.title}
                onChange={(e) => setVideoForm({ ...videoForm, title: e.target.value })}
              />
              <GlassTextarea
                placeholder="Описание"
                value={videoForm.description}
                onChange={(e) => setVideoForm({ ...videoForm, description: e.target.value })}
              />
              <GlassInput
                placeholder="Cover URL"
                value={videoForm.coverUrl}
                onChange={(e) => setVideoForm({ ...videoForm, coverUrl: e.target.value })}
              />
              <GlassInput
                placeholder="Yandex Disk public link"
                value={videoForm.yandexPublicUrl}
                onChange={(e) =>
                  setVideoForm({ ...videoForm, yandexPublicUrl: e.target.value })
                }
              />
              <label className="admin-check">
                <select
                  value={videoForm.visibility}
                  onChange={(e) => setVideoForm({ ...videoForm, visibility: e.target.value })}
                >
                  <option value="public">Public</option>
                  <option value="private">Private</option>
                </select>
              </label>
              <label className="admin-check">
                <input
                  type="checkbox"
                  checked={videoForm.allowDownload}
                  onChange={(e) =>
                    setVideoForm({ ...videoForm, allowDownload: e.target.checked })
                  }
                />
                Разрешить скачивание студентам
              </label>
              <GlassButton
                variant="primary"
                onClick={async () => {
                  await apiCall('adminSaveVideo', videoForm);
                  setVideoForm({
                    title: '',
                    description: '',
                    coverUrl: '',
                    yandexPublicUrl: '',
                    visibility: 'public',
                    allowDownload: true,
                  });
                  await reload();
                  setMsg('Видео сохранено');
                }}
              >
                Сохранить видео
              </GlassButton>
            </GlassPanel>
            {data.videos.map((v) => (
              <GlassPanel key={v.id} className="admin-card row-between">
                <div>
                  <strong>{v.title}</strong>
                  <div className="muted">
                    {v.visibility} · {v.published ? 'published' : 'hidden'} · DL{' '}
                    {v.allowDownload ? 'on' : 'off'}
                  </div>
                </div>
                <GlassButton
                  variant="ghost"
                  onClick={async () => {
                    await apiCall('adminDeleteVideo', { id: v.id });
                    await reload();
                  }}
                >
                  Скрыть
                </GlassButton>
              </GlassPanel>
            ))}
          </div>
        ) : null}

        {section === 'users' ? (
          <div className="stack-lg">
            {data.users.map((u) => (
              <GlassPanel key={u.id} className="admin-card row-between">
                <div>
                  <strong>
                    {u.firstName} @{u.username}
                  </strong>
                  <div className="muted">role: {u.role}</div>
                </div>
                <select
                  value={u.role}
                  onChange={async (e) => {
                    await apiCall('adminSetUserRole', { userId: u.id, role: e.target.value });
                    await reload();
                    await refreshConfig();
                  }}
                >
                  <option value="guest">guest</option>
                  <option value="student">student</option>
                  <option value="admin">admin</option>
                </select>
              </GlassPanel>
            ))}
          </div>
        ) : null}

        {['groups', 'codes', 'banners', 'stories', 'promotions', 'courses'].includes(section) ? (
          <EntityEditor
            type={
              section === 'groups'
                ? 'group'
                : section === 'codes'
                  ? 'code'
                  : section === 'banners'
                    ? 'banner'
                    : section === 'stories'
                      ? 'story'
                      : section === 'promotions'
                        ? 'promotion'
                        : 'course'
            }
            items={
              data[
                section === 'groups'
                  ? 'groups'
                  : section === 'codes'
                    ? 'codes'
                    : section
              ]
            }
            onChange={reload}
          />
        ) : null}

        {section === 'appearance' ? (
          <ThemeEditor
            theme={config.theme}
            onSave={(theme) => saveConfig('theme', theme)}
          />
        ) : null}

        {section === 'layout' ? (
          <LayoutEditor
            layout={config.layout}
            onSave={(layout) => saveConfig('layout', layout)}
          />
        ) : null}

        {section === 'copy' ? (
          <JsonEditor
            title="Тексты приложения"
            value={config.copy}
            onSave={(copy) => saveConfig('copy', copy)}
          />
        ) : null}

        {section === 'tour' ? (
          <JsonEditor
            title="Шаги тура"
            value={config.tourSteps}
            onSave={(tour) => saveConfig('tour', tour)}
          />
        ) : null}

        {section === 'features' ? (
          <FlagsEditor
            features={config.features}
            onSave={(features) => saveConfig('features', features)}
          />
        ) : null}

        {section === 'player' ? (
          <JsonEditor
            title="Настройки плеера"
            value={config.player}
            onSave={(player) => saveConfig('player', player)}
          />
        ) : null}

        {section === 'notifications' ? (
          <GlassPanel className="admin-card stack">
            <h2>Отправить уведомление</h2>
            <GlassInput
              placeholder="Заголовок"
              value={notif.title}
              onChange={(e) => setNotif({ ...notif, title: e.target.value })}
            />
            <GlassTextarea
              placeholder="Текст"
              value={notif.body}
              onChange={(e) => setNotif({ ...notif, body: e.target.value })}
            />
            <GlassButton
              variant="primary"
              onClick={async () => {
                await apiCall('sendNotification', notif);
                setNotif({ title: '', body: '' });
                await reload();
                setMsg('Уведомление отправлено');
              }}
            >
              Отправить
            </GlassButton>
            {data.notifications.map((n) => (
              <div key={n.id} className="muted">
                {n.title} — {n.body}
              </div>
            ))}
          </GlassPanel>
        ) : null}

        {section === 'integrations' ? (
          <GlassPanel className="admin-card stack">
            <h2>Подключение Bot API</h2>
            <p className="muted">
              Вставьте токен из @BotFather. Токен сохраняется только на сервере и никогда не
              возвращается в интерфейс.
            </p>
            <div className="muted">
              Статус:{' '}
              {integration?.bot?.connected
                ? `подключён @${integration.bot.username}`
                : 'не подключён'}
            </div>
            <GlassInput
              type="password"
              placeholder="123456:ABC-DEF..."
              value={botToken}
              onChange={(e) => setBotToken(e.target.value)}
            />
            <div style={{ display: 'flex', gap: 8 }}>
              <GlassButton
                variant="primary"
                onClick={async () => {
                  try {
                    const res = await apiCall('connectBot', { token: botToken });
                    setBotToken('');
                    setMsg(`Подключён @${res.bot.username}`);
                    await reload();
                  } catch (e) {
                    setMsg(e.message);
                  }
                }}
              >
                Подключить
              </GlassButton>
              <GlassButton
                variant="ghost"
                onClick={async () => {
                  await apiCall('disconnectBot');
                  await reload();
                  setMsg('Отключено');
                }}
              >
                Отключить
              </GlassButton>
            </div>
            <JsonEditor
              title="Тексты бота"
              value={integration?.botConfig || {}}
              onSave={(bot) => saveConfig('bot', bot)}
            />
          </GlassPanel>
        ) : null}
      </main>
    </div>
  );
}

function Stat({ label, value }) {
  return (
    <GlassPanel className="admin-stat">
      <div className="muted">{label}</div>
      <strong>{value}</strong>
    </GlassPanel>
  );
}

function EntityEditor({ type, items, onChange }) {
  const [form, setForm] = useState({});
  return (
    <div className="stack-lg">
      <GlassPanel className="admin-card stack">
        <h2>Новая запись ({type})</h2>
        <GlassTextarea
          placeholder='JSON полей, например {"name":"Группа Б"} или {"code":"ABC","active":true}'
          value={form.raw || ''}
          onChange={(e) => setForm({ raw: e.target.value })}
        />
        <GlassButton
          variant="primary"
          onClick={async () => {
            const data = JSON.parse(form.raw || '{}');
            await apiCall('adminSaveEntity', { type, data });
            setForm({});
            onChange();
          }}
        >
          Сохранить
        </GlassButton>
      </GlassPanel>
      {(items || []).map((item) => (
        <GlassPanel key={item.id} className="admin-card row-between">
          <pre className="admin-pre">{JSON.stringify(item, null, 2)}</pre>
          <GlassButton
            variant="ghost"
            onClick={async () => {
              await apiCall('adminDeleteEntity', { type, id: item.id });
              onChange();
            }}
          >
            Удалить
          </GlassButton>
        </GlassPanel>
      ))}
    </div>
  );
}

function ThemeEditor({ theme, onSave }) {
  const [t, setT] = useState(theme);
  return (
    <GlassPanel className="admin-card stack">
      <h2>Оформление</h2>
      {['accentGold', 'accentMagenta', 'accentCyan', 'bg', 'logoUrl'].map((key) => (
        <label key={key} className="admin-field">
          {key}
          <GlassInput value={t[key] || ''} onChange={(e) => setT({ ...t, [key]: e.target.value })} />
        </label>
      ))}
      <GlassButton variant="primary" onClick={() => onSave(t)}>
        Сохранить тему
      </GlassButton>
    </GlassPanel>
  );
}

function LayoutEditor({ layout, onSave }) {
  const [rows, setRows] = useState(layout.homeRows || []);
  return (
    <GlassPanel className="admin-card stack">
      <h2>Полки главной</h2>
      {rows.map((row, i) => (
        <div key={row.id} className="row-between">
          <GlassInput
            value={row.title}
            onChange={(e) => {
              const next = [...rows];
              next[i] = { ...row, title: e.target.value };
              setRows(next);
            }}
          />
          <label className="admin-check">
            <input
              type="checkbox"
              checked={row.visible !== false}
              onChange={(e) => {
                const next = [...rows];
                next[i] = { ...row, visible: e.target.checked };
                setRows(next);
              }}
            />
            visible
          </label>
        </div>
      ))}
      <GlassButton variant="primary" onClick={() => onSave({ ...layout, homeRows: rows })}>
        Сохранить layout
      </GlassButton>
    </GlassPanel>
  );
}

function FlagsEditor({ features, onSave }) {
  const [f, setF] = useState(features);
  return (
    <GlassPanel className="admin-card stack">
      <h2>Модули</h2>
      {Object.keys(f).map((key) => (
        <label key={key} className="admin-check">
          <input
            type="checkbox"
            checked={!!f[key]}
            onChange={(e) => setF({ ...f, [key]: e.target.checked })}
          />
          {key}
        </label>
      ))}
      <GlassButton variant="primary" onClick={() => onSave(f)}>
        Сохранить
      </GlassButton>
    </GlassPanel>
  );
}

function JsonEditor({ title, value, onSave }) {
  const [raw, setRaw] = useState(JSON.stringify(value, null, 2));
  useEffect(() => {
    setRaw(JSON.stringify(value, null, 2));
  }, [value]);
  return (
    <GlassPanel className="admin-card stack">
      <h2>{title}</h2>
      <GlassTextarea value={raw} onChange={(e) => setRaw(e.target.value)} style={{ minHeight: 220 }} />
      <GlassButton
        variant="primary"
        onClick={() => {
          onSave(JSON.parse(raw));
        }}
      >
        Сохранить
      </GlassButton>
    </GlassPanel>
  );
}
