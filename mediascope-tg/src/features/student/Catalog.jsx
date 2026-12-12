import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BrandLoader } from '../../components/brand/SplashScreen.jsx';
import { GlassInput } from '../../components/glass/Glass.jsx';
import { apiCall } from '../../lib/api.js';
import { useApp } from '../../lib/AppContext.jsx';
import './student.css';

export function Catalog() {
  const nav = useNavigate();
  const { copy } = useApp();
  const [q, setQ] = useState('');
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await apiCall('listVideos', { q });
        if (alive) setVideos(res.videos || []);
      } finally {
        if (alive) setLoading(false);
      }
    }, 200);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [q]);

  return (
    <div className="page fade-up">
      <h1>Каталог</h1>
      <GlassInput
        placeholder="Поиск видео…"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        style={{ marginBottom: 16 }}
      />
      {loading ? (
        <BrandLoader />
      ) : videos.length === 0 ? (
        <p className="muted">{copy.emptyCatalog}</p>
      ) : (
        <div className="catalog-grid">
          {videos.map((v) => (
            <article key={v.id} className="poster" onClick={() => nav(`/watch/${v.id}`)}>
              <div className="poster-art">
                {v.coverUrl ? <img src={v.coverUrl} alt="" /> : null}
                {v.visibility === 'private' ? (
                  <span className="poster-badge">Private</span>
                ) : null}
              </div>
              <div className="poster-title">{v.title}</div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
