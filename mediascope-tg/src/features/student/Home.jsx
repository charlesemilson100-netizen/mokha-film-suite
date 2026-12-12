import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import logo from '../../assets/brand/mediascope-logo.png';
import { BrandLoader } from '../../components/brand/SplashScreen.jsx';
import { GlassButton, GlassPanel } from '../../components/glass/Glass.jsx';
import { apiCall, haptic } from '../../lib/api.js';
import { useApp } from '../../lib/AppContext.jsx';
import './student.css';

export function Home() {
  const nav = useNavigate();
  const { copy, features, layout, theme } = useApp();
  const [data, setData] = useState(null);
  const [story, setStory] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const home = await apiCall('getHome');
        if (alive) setData(home);
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  if (loading) return <BrandLoader />;
  if (!data) return null;

  const rows = (layout.homeRows || []).filter((r) => r.visible !== false);
  const logoSrc = theme.logoUrl || logo;

  return (
    <div className="page fade-up">
      <div className="topbar">
        <div className="brand-mini">
          <img src={logoSrc} alt="" />
          <div>
            <strong>{copy.appName}</strong>
            <div className="muted" style={{ fontSize: 12 }}>
              {copy.tagline}
            </div>
          </div>
        </div>
        <button
          type="button"
          className="icon-btn"
          aria-label="Уведомления"
          onClick={() => nav('/notifications')}
        >
          🔔
        </button>
      </div>

      {features.stories && data.stories?.length ? (
        <div className="stories-row">
          {data.stories.map((s) => (
            <button
              key={s.id}
              type="button"
              className="story-bubble"
              onClick={() => {
                haptic();
                setStory(s);
              }}
            >
              <div className="story-ring">
                <img src={s.mediaUrl} alt="" />
              </div>
              <span>{s.title}</span>
            </button>
          ))}
        </div>
      ) : null}

      {features.banners && data.banners?.[0] ? (
        <div className="hero-banner glass-panel">
          <img src={data.banners[0].imageUrl} alt="" />
          <div className="hero-overlay">
            <h1>{data.banners[0].title}</h1>
            <p className="muted">{data.banners[0].subtitle}</p>
            {data.banners[0].ctaLabel ? (
              <div style={{ marginTop: 10 }}>
                <GlassButton
                  variant="primary"
                  onClick={() => data.shelves.public[0] && nav(`/watch/${data.shelves.public[0].id}`)}
                >
                  {data.banners[0].ctaLabel}
                </GlassButton>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {rows.map((row) => {
        if (row.type === 'courses' && features.courses) {
          return (
            <Shelf
              key={row.id}
              title={row.title}
              items={(data.courses || []).map((c) => ({
                id: `c-${c.id}`,
                title: c.title,
                coverUrl: c.coverUrl,
                badge: 'Курс',
              }))}
              onOpen={() => nav('/courses')}
            />
          );
        }
        if (row.type === 'promotions' && features.promotions) {
          return (
            <Shelf
              key={row.id}
              title={row.title}
              items={(data.promotions || []).map((p) => ({
                id: `p-${p.id}`,
                title: p.title,
                coverUrl: p.imageUrl,
                badge: 'Акция',
              }))}
            />
          );
        }
        const shelfKey = row.type === 'my_videos' ? 'my_videos' : row.type;
        const items = data.shelves?.[shelfKey] || [];
        if (!items.length) return null;
        return (
          <Shelf
            key={row.id}
            title={row.title}
            items={items}
            onOpen={(id) => nav(`/watch/${id}`)}
          />
        );
      })}

      {story ? (
        <div className="tour-root" onClick={() => setStory(null)}>
          <GlassPanel className="tour-card" onClick={(e) => e.stopPropagation()}>
            <img src={story.mediaUrl} alt="" style={{ borderRadius: 16, marginBottom: 12 }} />
            <h2>{story.title}</h2>
            <GlassButton variant="primary" onClick={() => setStory(null)}>
              Закрыть
            </GlassButton>
          </GlassPanel>
        </div>
      ) : null}
    </div>
  );
}

function Shelf({ title, items, onOpen }) {
  if (!items?.length) return null;
  return (
    <section className="shelf">
      <h2 className="shelf-title">{title}</h2>
      <div className="row-scroll">
        {items.map((item) => (
          <article
            key={item.id}
            className="poster"
            onClick={() => onOpen?.(item.id)}
            onKeyDown={() => {}}
          >
            <div className="poster-art">
              {item.coverUrl ? <img src={item.coverUrl} alt="" /> : null}
              {item.visibility === 'private' || item.badge ? (
                <span className="poster-badge">{item.badge || 'Private'}</span>
              ) : null}
              {item.positionSec ? (
                <div className="progress-rail">
                  <i style={{ width: `${Math.min(90, (item.positionSec / 180) * 100)}%` }} />
                </div>
              ) : null}
            </div>
            <div className="poster-title">{item.title}</div>
          </article>
        ))}
      </div>
    </section>
  );
}
