import React from 'react';
import { Icon } from './Icon';
import { MAX_NAME_LENGTH, sanitizeName } from '../../engine/userProfile';

export const WelcomeNameModal = ({ onSubmit, onSkip }) => {
    const [value, setValue] = React.useState('');
    const inputRef = React.useRef(null);
    const cleaned = sanitizeName(value);

    React.useEffect(() => {
        const t = setTimeout(() => { if (inputRef.current) inputRef.current.focus(); }, 60);
        return () => clearTimeout(t);
    }, []);

    const submit = (event) => {
        if (event) event.preventDefault();
        if (!cleaned) return;
        onSubmit(cleaned);
    };

    return (
        <div className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/70 backdrop-blur-sm" data-testid="welcome-name-modal">
            <form
                onSubmit={submit}
                className="bg-panel-light dark:bg-panel-dark border border-border-light dark:border-border-dark rounded-2xl shadow-2xl w-full max-w-md mx-4 p-6 animate-slide-up"
            >
                <div className="flex items-center gap-3 mb-4">
                    <div className="w-10 h-10 rounded-xl bg-primary/15 border border-primary/30 flex items-center justify-center">
                        <Icon name="Clapperboard" size={20} className="text-primary" />
                    </div>
                    <div>
                        <h2 className="text-base font-black text-textMain-light dark:text-textMain-dark leading-tight">Welcome to MOKHA FILM Suite</h2>
                        <p className="text-[11px] text-textMuted-light dark:text-textMuted-dark">Let us introduce ourselves first.</p>
                    </div>
                </div>

                <label htmlFor="mokha-user-name" className="text-[10px] font-bold uppercase tracking-wider text-textMuted-light dark:text-textMuted-dark mb-1.5 block">
                    What should I call you?
                </label>
                <input
                    id="mokha-user-name"
                    ref={inputRef}
                    value={value}
                    maxLength={MAX_NAME_LENGTH}
                    onChange={(e) => setValue(e.target.value)}
                    placeholder="Your name"
                    autoComplete="off"
                    className="w-full bg-input-light dark:bg-input-dark border border-border-light dark:border-border-dark rounded-lg px-3 py-2.5 text-sm text-textMain-light dark:text-textMain-dark outline-none focus:border-primary transition-colors"
                />
                <p className="text-[11px] text-textMuted-light dark:text-textMuted-dark mt-2 min-h-[16px]">
                    {cleaned ? `Nice to meet you, ${cleaned}. I will greet you by name and tailor my advice.` : 'Stored only on this computer. You can change it any time in Settings.'}
                </p>

                <div className="flex items-center justify-between mt-5">
                    <button type="button" onClick={onSkip} className="text-xs text-textMuted-light dark:text-textMuted-dark hover:text-primary transition-colors">
                        Skip for now
                    </button>
                    <button
                        type="submit"
                        disabled={!cleaned}
                        className="px-5 py-2 text-xs font-black rounded-lg bg-primary hover:bg-primaryHover text-white transition-all shadow-sm disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                        Continue
                    </button>
                </div>
            </form>
        </div>
    );
};
