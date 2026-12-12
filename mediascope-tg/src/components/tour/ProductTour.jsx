import { useState } from 'react';
import logo from '../../assets/brand/mediascope-logo.png';
import { GlassButton, GlassPanel } from '../glass/Glass.jsx';
import { addToHomeScreen } from '../../lib/api.js';
import './tour.css';

export function ProductTour({ steps, onComplete, copy }) {
  const [index, setIndex] = useState(0);
  const step = steps[index] || steps[0];
  const last = index >= steps.length - 1;

  function next() {
    if (last) {
      if (index === steps.length - 1) addToHomeScreen();
      onComplete();
      return;
    }
    setIndex((i) => i + 1);
  }

  if (!step) return null;

  return (
    <div className="tour-root">
      <GlassPanel className="tour-card fade-up">
        <img src={logo} alt="" className="tour-logo" />
        <div className="tour-dots">
          {steps.map((_, i) => (
            <span key={i} className={i === index ? 'on' : ''} />
          ))}
        </div>
        <h2>{step.title}</h2>
        <p className="muted">{step.body}</p>
        <div className="tour-actions">
          <GlassButton variant="ghost" onClick={onComplete}>
            Пропустить
          </GlassButton>
          <GlassButton variant="primary" onClick={next}>
            {step.ctaLabel || (last ? 'Готово' : 'Далее')}
          </GlassButton>
        </div>
        {last ? (
          <p className="tour-hint muted">{copy?.addHomeLabel || 'На экран «Домой»'}</p>
        ) : null}
      </GlassPanel>
    </div>
  );
}
