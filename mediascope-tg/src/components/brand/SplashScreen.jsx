import logo from '../../assets/brand/mediascope-logo.png';
import './splash.css';

export function SplashScreen({ visible }) {
  if (!visible) return null;
  return (
    <div className="splash-root" role="status" aria-live="polite">
      <div className="splash-glow" />
      <img src={logo} alt="Киношкола МЕДИАСКОП" className="splash-logo" />
      <div className="splash-wordmark">
        <div className="splash-outline">КИНОШКОЛА</div>
        <div className="splash-gold">МЕДИАСКОП</div>
        <div className="splash-tag">Для детей и взрослых</div>
      </div>
      <div className="splash-bar">
        <div className="splash-bar-fill" />
      </div>
    </div>
  );
}

export function BrandLoader({ label = 'Загрузка…' }) {
  return (
    <div className="brand-loader">
      <img src={logo} alt="" className="brand-loader-cam" />
      <span>{label}</span>
    </div>
  );
}
