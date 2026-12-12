import './glass.css';

export function GlassPanel({ className = '', children, style, onClick }) {
  return (
    <div className={`glass-panel ${className}`} style={style} onClick={onClick}>
      {children}
    </div>
  );
}

export function GlassButton({
  children,
  variant = 'primary',
  className = '',
  type = 'button',
  ...props
}) {
  return (
    <button type={type} className={`glass-btn glass-btn-${variant} ${className}`} {...props}>
      {children}
    </button>
  );
}

export function GlassInput({ className = '', ...props }) {
  return <input className={`glass-input ${className}`} {...props} />;
}

export function GlassTextarea({ className = '', ...props }) {
  return <textarea className={`glass-input glass-textarea ${className}`} {...props} />;
}

export function GlassSheet({ open, onClose, title, children }) {
  if (!open) return null;
  return (
    <div className="glass-sheet-root" onClick={onClose}>
      <div className="glass-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="glass-sheet-handle" />
        {title ? <h3 className="glass-sheet-title">{title}</h3> : null}
        <div className="glass-sheet-body">{children}</div>
      </div>
    </div>
  );
}

export function TabBar({ tabs, active, onChange }) {
  return (
    <nav className="glass-tabbar" aria-label="Навигация">
      <div className="glass-tabbar-inner">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`glass-tab ${active === t.id ? 'active' : ''}`}
            onClick={() => onChange(t.id)}
          >
            <span className="glass-tab-icon">{t.icon}</span>
            <span>{t.label}</span>
          </button>
        ))}
      </div>
    </nav>
  );
}
