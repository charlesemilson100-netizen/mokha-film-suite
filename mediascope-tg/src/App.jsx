import { useState } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { SplashScreen } from './components/brand/SplashScreen.jsx';
import { TabBar } from './components/glass/Glass.jsx';
import { ProductTour } from './components/tour/ProductTour.jsx';
import { Admin } from './features/admin/Admin.jsx';
import { Player } from './features/player/Player.jsx';
import { Catalog } from './features/student/Catalog.jsx';
import { Courses } from './features/student/Courses.jsx';
import { Home } from './features/student/Home.jsx';
import { Notifications } from './features/student/Notifications.jsx';
import { Profile } from './features/student/Profile.jsx';
import { apiCall } from './lib/api.js';
import { AppProvider, useApp } from './lib/AppContext.jsx';
import './styles/tokens.css';

function Shell() {
  const { booting, user, features, layout, tourSteps, copy, setUser } = useApp();
  const [tourOpen, setTourOpen] = useState(true);
  const loc = useLocation();
  const nav = useNavigate();

  const hideNav =
    loc.pathname.startsWith('/admin') ||
    loc.pathname.startsWith('/watch') ||
    loc.pathname.startsWith('/notifications');

  const tabMap = {
    home: { id: 'home', label: 'Главная', icon: '⌂', path: '/' },
    catalog: { id: 'catalog', label: 'Каталог', icon: '▣', path: '/catalog' },
    courses: { id: 'courses', label: 'Курсы', icon: '🎓', path: '/courses' },
    profile: { id: 'profile', label: 'Профиль', icon: '☺', path: '/profile' },
  };

  const tabs = (layout.navTabs || ['home', 'catalog', 'courses', 'profile'])
    .filter((id) => tabMap[id])
    .filter((id) => (id === 'courses' ? features.courses !== false : true))
    .map((id) => tabMap[id]);

  const active =
    tabs.find((t) => (t.path === '/' ? loc.pathname === '/' : loc.pathname.startsWith(t.path)))
      ?.id || 'home';

  const showTour =
    features.tour &&
    tourOpen &&
    user &&
    !user.onboardingCompleted &&
    !loc.pathname.startsWith('/admin');

  return (
    <div className="app-shell">
      <SplashScreen visible={booting} />
      {showTour ? (
        <ProductTour
          steps={tourSteps}
          copy={copy}
          onComplete={async () => {
            setTourOpen(false);
            const res = await apiCall('completeOnboarding');
            setUser(res.user);
          }}
        />
      ) : null}
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/catalog" element={<Catalog />} />
        <Route path="/courses" element={<Courses />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/notifications" element={<Notifications />} />
        <Route path="/watch/:id" element={<Player />} />
        <Route path="/admin/*" element={<Admin />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      {!hideNav && !booting ? (
        <TabBar
          tabs={tabs}
          active={active}
          onChange={(id) => {
            const t = tabs.find((x) => x.id === id);
            if (t) nav(t.path);
          }}
        />
      ) : null}
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <Shell />
    </AppProvider>
  );
}
