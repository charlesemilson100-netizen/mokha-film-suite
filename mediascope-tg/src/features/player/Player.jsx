import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { BrandLoader } from '../../components/brand/SplashScreen.jsx';
import { GlassButton, GlassInput, GlassPanel, GlassSheet } from '../../components/glass/Glass.jsx';
import { apiCall, haptic } from '../../lib/api.js';
import { useApp } from '../../lib/AppContext.jsx';
import './player.css';

export function Player() {
  const { id } = useParams();
  const nav = useNavigate();
  const { copy, features, player: playerCfg, user } = useApp();
  const videoRef = useRef(null);
  const [meta, setMeta] = useState(null);
  const [comments, setComments] = useState([]);
  const [src, setSrc] = useState('');
  const [error, setError] = useState('');
  const [showComments, setShowComments] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [busy, setBusy] = useState(true);

  useEffect(() => {
    let alive = true;
    (async () => {
      setBusy(true);
      try {
        const data = await apiCall('getVideo', { id: Number(id) });
        if (!alive) return;
        setMeta(data.video);
        setComments(data.comments || []);
        const play = await apiCall('resolvePlayback', { id: Number(id) });
        if (!alive) return;
        setSrc(play.url);
      } catch (e) {
        if (alive) setError(e.message);
      } finally {
        if (alive) setBusy(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [id]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el || !meta) return;
    const onTime = () => {
      if (Math.floor(el.currentTime) % 5 === 0) {
        apiCall('saveProgress', {
          videoId: Number(id),
          positionSec: Math.floor(el.currentTime),
        }).catch(() => {});
      }
    };
    el.addEventListener('timeupdate', onTime);
    if (meta.positionSec) {
      el.currentTime = meta.positionSec;
    }
    return () => el.removeEventListener('timeupdate', onTime);
  }, [meta, id, src]);

  async function toggleLike() {
    if (!features.likes) return;
    const res = await apiCall('toggleLike', { videoId: Number(id) });
    setMeta((m) => ({ ...m, liked: res.liked, likesCount: res.likesCount }));
    haptic();
  }

  async function sendComment() {
    const res = await apiCall('addComment', { videoId: Number(id), body: commentText });
    setComments((c) => [res.comment, ...c]);
    setCommentText('');
  }

  async function download() {
    try {
      const res = await apiCall('getDownloadUrl', { id: Number(id) });
      window.open(res.url, '_blank');
    } catch (e) {
      setError(e.message);
    }
  }

  function skip(dir) {
    const el = videoRef.current;
    if (!el) return;
    el.currentTime += dir * (playerCfg.skipSeconds || 10);
  }

  if (busy) return <BrandLoader label="Готовим плеер…" />;
  if (error && !meta) {
    return (
      <div className="page">
        <p>{error}</p>
        <GlassButton onClick={() => nav(-1)}>Назад</GlassButton>
      </div>
    );
  }

  const isStudent = user?.role === 'student' || user?.role === 'admin';

  return (
    <div className="player-page">
      <div className="player-stage">
        <button type="button" className="player-back" onClick={() => nav(-1)}>
          ←
        </button>
        {src ? (
          <video
            ref={videoRef}
            className="player-video"
            src={src}
            poster={meta?.coverUrl}
            controls={false}
            playsInline
            autoPlay={!playerCfg.autoplayMuted}
            onClick={() => {
              const el = videoRef.current;
              if (!el) return;
              if (el.paused) el.play();
              else el.pause();
            }}
          />
        ) : null}
        <div className="player-chrome">
          <div className="player-title">{meta?.title}</div>
          <div className="player-controls">
            <GlassButton variant="glass" onClick={() => skip(-1)}>
              −{playerCfg.skipSeconds || 10}s
            </GlassButton>
            <GlassButton
              variant="primary"
              onClick={() => {
                const el = videoRef.current;
                if (!el) return;
                if (el.paused) el.play();
                else el.pause();
              }}
            >
              Play / Pause
            </GlassButton>
            <GlassButton variant="glass" onClick={() => skip(1)}>
              +{playerCfg.skipSeconds || 10}s
            </GlassButton>
          </div>
          {playerCfg.showChapters && meta?.chapters?.length ? (
            <div className="player-chapters">
              {meta.chapters.map((ch, i) => (
                <button
                  key={i}
                  type="button"
                  className="chapter-chip"
                  onClick={() => {
                    if (videoRef.current) videoRef.current.currentTime = ch.startSec;
                  }}
                >
                  {ch.title}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </div>

      <div className="player-meta">
        <p className="muted">{meta?.description}</p>
        <div className="player-actions">
          {features.likes ? (
            <GlassButton variant={meta?.liked ? 'primary' : 'ghost'} onClick={toggleLike}>
              ♥ {copy.likeLabel} · {meta?.likesCount || 0}
            </GlassButton>
          ) : null}
          {features.comments ? (
            <GlassButton variant="ghost" onClick={() => setShowComments(true)}>
              💬 {copy.commentLabel}
            </GlassButton>
          ) : null}
          {features.downloads ? (
            meta?.canDownload || isStudent ? (
              <GlassButton variant="glass" onClick={download} disabled={!meta?.canDownload}>
                ⬇ {copy.downloadLabel}
              </GlassButton>
            ) : (
              <GlassPanel className="download-lock">
                <span>🔒 {copy.downloadLocked}</span>
              </GlassPanel>
            )
          ) : null}
        </div>
        {error ? <p className="muted">{error}</p> : null}
      </div>

      <GlassSheet
        open={showComments}
        onClose={() => setShowComments(false)}
        title={copy.commentLabel}
      >
        <div className="comments-stack">
          <div style={{ display: 'flex', gap: 8 }}>
            <GlassInput
              placeholder="Ваш комментарий…"
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
            />
            <GlassButton variant="primary" onClick={sendComment}>
              OK
            </GlassButton>
          </div>
          {comments.length === 0 ? (
            <p className="muted">{copy.emptyComments}</p>
          ) : (
            comments.map((c) => (
              <GlassPanel key={c.id} className="comment-item">
                <strong>{c.author?.firstName || 'User'}</strong>
                <p style={{ margin: '6px 0 0' }}>{c.body}</p>
                {c.mine ? (
                  <button
                    type="button"
                    className="linkish"
                    onClick={async () => {
                      await apiCall('deleteOwnComment', { id: c.id });
                      setComments((list) => list.filter((x) => x.id !== c.id));
                    }}
                  >
                    Удалить
                  </button>
                ) : null}
              </GlassPanel>
            ))
          )}
        </div>
      </GlassSheet>
    </div>
  );
}
