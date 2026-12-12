import { useEffect, useState } from 'react';
import { apiCall } from '../../lib/api.js';
import { GlassPanel } from '../../components/glass/Glass.jsx';

export function Courses() {
  const [courses, setCourses] = useState([]);
  useEffect(() => {
    apiCall('getHome').then((h) => setCourses(h.courses || []));
  }, []);
  return (
    <div className="page fade-up">
      <h1>Курсы</h1>
      <div className="stack">
        {courses.map((c) => (
          <GlassPanel key={c.id} className="profile-card">
            {c.coverUrl ? (
              <img
                src={c.coverUrl}
                alt=""
                style={{ borderRadius: 16, marginBottom: 10, maxHeight: 180, width: '100%', objectFit: 'cover' }}
              />
            ) : null}
            <h2 style={{ margin: 0 }}>{c.title}</h2>
            <p className="muted">{c.description}</p>
          </GlassPanel>
        ))}
      </div>
    </div>
  );
}
