import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { GlassButton, GlassInput, GlassPanel } from '../../components/glass/Glass.jsx';
import { addToHomeScreen, apiCall, haptic } from '../../lib/api.js';
import { useApp } from '../../lib/AppContext.jsx';
import { mockSetRole } from '../../lib/mockApi.js';
import './student.css';

export function Profile() {
  const { user, copy, features, setUser, refreshConfig } = useApp();
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState('');
  const [groups, setGroups] = useState([]);

  useEffect(() => {
    apiCall('getProfile').then((r) => setGroups(r.groups || []));
  }, [user?.role]);

  async function redeem() {
    try {
      const res = await apiCall('redeemCode', { code });
      setUser(res.user);
      setMsg('Код принят — добро пожаловать, студент!');
      haptic('medium');
      await refreshConfig();
    } catch (e) {
      setMsg(e.message);
    }
  }

  const roleLabel =
    user?.role === 'admin'
      ? copy.adminBadge
      : user?.role === 'student'
        ? copy.studentBadge
        : copy.guestBadge;

  return (
    <div className="page fade-up">
      <h1>Профиль</h1>
      <GlassPanel className="profile-card">
        <div className="profile-head">
          <div className="avatar">{(user?.firstName || '?')[0]}</div>
          <div>
            <h2 style={{ margin: 0 }}>
              {user?.firstName} {user?.lastName}
            </h2>
            {user?.username ? <div className="muted">@{user.username}</div> : null}
            <span className="role-pill">{roleLabel}</span>
          </div>
        </div>
      </GlassPanel>

      {features.redeemCode ? (
        <GlassPanel className="profile-card stack">
          <h3>{copy.redeemCta}</h3>
          <p className="muted" style={{ margin: 0 }}>
            {copy.redeemHint}
          </p>
          <GlassInput
            placeholder="MEDIA2026"
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
          <GlassButton variant="primary" onClick={redeem}>
            Активировать
          </GlassButton>
          {msg ? <p className="muted">{msg}</p> : null}
        </GlassPanel>
      ) : null}

      {groups.length ? (
        <GlassPanel className="profile-card">
          <h3>Группы</h3>
          {groups.map((g) => (
            <div key={g.id}>{g.name}</div>
          ))}
        </GlassPanel>
      ) : null}

      <div className="stack">
        {features.homeScreenCta ? (
          <GlassButton variant="glass" onClick={() => addToHomeScreen()}>
            {copy.addHomeLabel}
          </GlassButton>
        ) : null}
        {user?.role === 'admin' ? (
          <Link to="/admin">
            <GlassButton variant="primary" style={{ width: '100%' }}>
              Админ-панель
            </GlassButton>
          </Link>
        ) : null}
        {/* Local demo helpers */}
        {!window.Telegram?.WebApp?.initData ? (
          <GlassPanel className="profile-card stack">
            <h3>Demo roles</h3>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {['guest', 'student', 'admin'].map((r) => (
                <GlassButton
                  key={r}
                  variant="ghost"
                  onClick={async () => {
                    mockSetRole(r);
                    await refreshConfig();
                  }}
                >
                  {r}
                </GlassButton>
              ))}
            </div>
          </GlassPanel>
        ) : null}
      </div>
    </div>
  );
}
