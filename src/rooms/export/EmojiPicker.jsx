import React, { useEffect, useRef, useState } from 'react';

export const SCRIPT_EMOJIS = [
    '😀', '😃', '😄', '😁', '😅', '😂', '🤣', '😊', '😇', '🙂', '😉', '😌', '😍', '🥰', '😘',
    '😗', '😙', '😚', '😋', '😛', '😜', '🤪', '😝', '🤑', '🤗', '🤭', '🤫', '🤔', '🤐', '🤨',
    '😐', '😑', '😶', '😏', '😒', '🙄', '😬', '😮‍💨', '🤥', '😌', '😔', '😪', '🤤', '😴', '😷',
    '🤒', '🤕', '🤢', '🤮', '🥵', '🥶', '🥴', '😵', '🤯', '🤠', '🥳', '🥸', '😎', '🤓', '🧐',
    '😕', '😟', '🙁', '☹️', '😮', '😯', '😲', '😳', '🥺', '😦', '😧', '😨', '😰', '😥', '😢',
    '😭', '😱', '😖', '😣', '😞', '😓', '😩', '😫', '🥱', '😤', '😡', '😠', '🤬', '😈', '👿',
    '💀', '☠️', '💩', '🤡', '👹', '👺', '👻', '👽', '👾', '🤖', '😺', '😸', '😹', '😻', '😼',
    '👍', '👎', '👊', '✊', '🤛', '🤜', '👏', '🙌', '👐', '🤲', '🤝', '🙏', '✍️', '💪', '🦾',
    '👀', '👁️', '👅', '👄', '💋', '💘', '💝', '💖', '💗', '💓', '💞', '💕', '💟', '❣️', '💔',
    '❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍', '🤎', '💯', '💢', '💥', '💫', '💦', '💨',
    '🎬', '🎥', '📷', '📸', '📹', '🎞️', '📽️', '🎭', '🎪', '🎨', '🎤', '🎧', '🎼', '🎹', '🥁',
    '⭐', '🌟', '✨', '⚡', '🔥', '💥', '🌙', '☀️', '⛅', '🌧️', '⛈️', '🌈', '❄️', '💧', '🌊',
    '🏠', '🏢', '🏛️', '🏰', '⛪', '🕌', '🛕', '⛩️', '🗼', '🗽', '🗻', '🌋', '🏕️', '🏖️', '🏜️',
    '🚗', '🚕', '🚙', '🚌', '🚎', '🏎️', '🚓', '🚑', '🚒', '🚐', '🛻', '🚚', '🚛', '🚜', '🏍️',
    '✈️', '🛫', '🛬', '🛩️', '🚀', '🛸', '🚁', '🛶', '⛵', '🚤', '🛥️', '🛳️', '⛴️', '🚢', '🚂',
    '⏰', '⌛', '⏳', '📅', '📌', '📍', '🔍', '💡', '🔑', '🗝️', '🔒', '🔓', '🔔', '🔕', '📣',
];

export function EmojiPicker({ x, y, onPick, onClose }) {
    const ref = useRef(null);
    const [filter, setFilter] = useState('');
    useEffect(() => {
        const onDown = (e) => { if (ref.current && !ref.current.contains(e.target)) onClose(); };
        const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
        window.addEventListener('mousedown', onDown, true);
        window.addEventListener('keydown', onKey, true);
        return () => {
            window.removeEventListener('mousedown', onDown, true);
            window.removeEventListener('keydown', onKey, true);
        };
    }, [onClose]);

    const list = filter
        ? SCRIPT_EMOJIS.filter((e) => e.includes(filter))
        : SCRIPT_EMOJIS;
    const left = Math.max(8, Math.min(x, window.innerWidth - 320));
    const top = Math.max(8, Math.min(y, window.innerHeight - 360));

    return (
        <div
            ref={ref}
            data-export-emoji-picker="true"
            className="fixed z-[9600] w-[300px] rounded-xl border border-white/10 bg-[#161a22] shadow-2xl overflow-hidden"
            style={{ left, top }}
            onContextMenu={(e) => e.preventDefault()}
        >
            <div className="px-3 py-2 border-b border-white/10 flex items-center gap-2">
                <input
                    autoFocus
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                    placeholder="Search emoji…"
                    className="flex-1 bg-black/30 border border-white/10 rounded-md px-2 py-1 text-xs text-neutral-100 outline-none focus:border-primary"
                />
                <button type="button" onClick={onClose} className="text-[10px] font-bold text-neutral-500 hover:text-white">Esc</button>
            </div>
            <div className="max-h-64 overflow-y-auto custom-scrollbar p-2 grid grid-cols-8 gap-0.5">
                {list.map((emoji) => (
                    <button
                        key={emoji}
                        type="button"
                        title={emoji}
                        onClick={() => { onPick(emoji); onClose(); }}
                        className="h-8 rounded-md text-lg hover:bg-white/10"
                    >
                        {emoji}
                    </button>
                ))}
                {list.length === 0 && <div className="col-span-8 text-center text-[11px] text-neutral-500 py-6">No matches</div>}
            </div>
        </div>
    );
}
