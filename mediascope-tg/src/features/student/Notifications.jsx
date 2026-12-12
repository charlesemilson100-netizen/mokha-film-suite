import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { GlassButton, GlassPanel } from '../../components/glass/Glass.jsx';
import { apiCall } from '../../lib/api.js';

export function Notifications() {
  const nav = useNavigate();
  const [items, setItems] = useState([]);

  async function load() {
    const res = await apiCall('listNotifications');
    setItems(res.notifications || []);
  }

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="page fade-up">
      <div className="topbar">
        <h1>Уведомления</h1>
        <GlassButton variant="ghost" onClick={() => nav(-1)}>
          Назад
        </GlassButton>
      </div>
      <div className="stack">
        {items.map((n) => (
          <GlassPanel
            key={n.id}
            className="profile-card"
            onClick={async () => {
              await apiCall('markNotificationRead', { id: n.id });
              load();
            }}
            style={{ opacity: n.read ? 0.65 : 1, cursor: 'pointer' }}
          >
            <strong>{n.title}</strong>
            <p className="muted" style={{ margin: '6px 0 0' }}>
              {n.body}
            </p>
          </GlassPanel>
        ))}
      </div>
    </div>
  );
}
