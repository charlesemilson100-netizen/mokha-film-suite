import React, { useMemo, useRef, useState } from 'react';
import { Icon } from '../../components/ui/Icon';
import { cropAvatarFile } from '../../core/avatarCrop';
import { colorForCharacter, colorForLocation, paletteColorForName, setCharacterColor, setLocationColor } from '../../core/scriptStyles';

function Avatar({ src, name, color }) {
    if (src) {
        return <img src={src} alt="" className="w-9 h-9 rounded-lg object-cover border border-white/10 shrink-0" />;
    }
    return (
        <span
            className="w-9 h-9 rounded-lg flex items-center justify-center text-[11px] font-black text-black shrink-0"
            style={{ background: color || paletteColorForName(name || 'A') }}
        >
            {String(name || '?').slice(0, 1).toUpperCase()}
        </span>
    );
}

export function CastPanel({
    doc,
    characters = [],
    locations = [],
    onCreateCharacter,
    onUpdateCharacter,
    onCreateLocation,
    onUpdateLocation,
    onSwapRoles,
    onSwapLocations,
}) {
    const fileRef = useRef(null);
    const [avatarTargetId, setAvatarTargetId] = useState(null);
    const [draft, setDraft] = useState({ name: '', role: '', appearance: '' });
    const [locDraft, setLocDraft] = useState({ name: '', description: '' });
    const [swapA, setSwapA] = useState('');
    const [swapB, setSwapB] = useState('');
    const [locA, setLocA] = useState('');
    const [locB, setLocB] = useState('');
    const [busy, setBusy] = useState('');
    const [error, setError] = useState('');

    const docCharacters = useMemo(() => {
        const names = new Set();
        (doc?.blocks || []).forEach((b) => {
            if (b.type === 'character' && String(b.text || '').trim()) names.add(String(b.text).trim().toUpperCase());
        });
        characters.forEach((c) => { if (c.name) names.add(String(c.name).trim().toUpperCase()); });
        return Array.from(names).sort();
    }, [doc, characters]);

    const docLocations = useMemo(() => {
        const names = new Set();
        (doc?.blocks || []).forEach((b) => {
            if (b.type === 'sceneHeading' && String(b.text || '').trim()) names.add(String(b.text).trim());
        });
        locations.forEach((l) => { if (l.name) names.add(String(l.name).trim()); });
        return Array.from(names).sort((a, b) => a.localeCompare(b));
    }, [doc, locations]);

    const pickAvatar = async (file) => {
        if (!avatarTargetId || !file) return;
        setBusy('avatar');
        setError('');
        try {
            const dataUrl = await cropAvatarFile(file);
            onUpdateCharacter(avatarTargetId, 'avatar', dataUrl);
        } catch (e) {
            setError(e.message || 'Could not crop avatar');
        } finally {
            setBusy('');
            setAvatarTargetId(null);
            if (fileRef.current) fileRef.current.value = '';
        }
    };

    return (
        <div className="flex flex-col h-full min-h-0" data-export-cast="true">
            <div className="flex-1 overflow-y-auto custom-scrollbar">
                <div className="px-3 py-2.5 border-b border-white/5">
                    <div className="text-[9px] font-black uppercase tracking-[0.18em] text-neutral-500 mb-2">Create character</div>
                    <div className="space-y-1.5">
                        <input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="Name" className="w-full bg-black/30 border border-white/10 rounded-md px-2 py-1.5 text-[11px] outline-none focus:border-primary" />
                        <input value={draft.role} onChange={(e) => setDraft({ ...draft, role: e.target.value })} placeholder="Role" className="w-full bg-black/30 border border-white/10 rounded-md px-2 py-1.5 text-[11px] outline-none focus:border-primary" />
                        <input value={draft.appearance} onChange={(e) => setDraft({ ...draft, appearance: e.target.value })} placeholder="Appearance" className="w-full bg-black/30 border border-white/10 rounded-md px-2 py-1.5 text-[11px] outline-none focus:border-primary" />
                        <button
                            type="button"
                            disabled={!draft.name.trim()}
                            onClick={() => {
                                onCreateCharacter(draft);
                                setDraft({ name: '', role: '', appearance: '' });
                            }}
                            className="w-full py-1.5 rounded-md text-[10px] font-black bg-primary/20 text-primary border border-primary/50 disabled:opacity-40"
                        >
                            Add to whole app
                        </button>
                    </div>
                </div>

                <div className="px-3 py-2.5 border-b border-white/5 space-y-2">
                    <div className="text-[9px] font-black uppercase tracking-[0.18em] text-neutral-500">Cast</div>
                    {characters.length === 0 && <div className="text-[11px] text-neutral-600">No characters in the library yet.</div>}
                    {characters.map((char) => (
                        <div key={char.id} className="flex items-start gap-2 rounded-lg border border-white/10 p-2">
                            <button
                                type="button"
                                title="Set square avatar"
                                onClick={() => { setAvatarTargetId(char.id); fileRef.current?.click(); }}
                                className="relative group shrink-0"
                            >
                                <Avatar src={char.avatar} name={char.name} color={char.color || colorForCharacter(char.name)} />
                                <span className="absolute inset-0 rounded-lg bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center text-[9px] font-bold text-white">Photo</span>
                            </button>
                            <div className="flex-1 min-w-0 space-y-1">
                                <input value={char.name} onChange={(e) => onUpdateCharacter(char.id, 'name', e.target.value)} className="w-full bg-transparent text-[11px] font-bold text-neutral-100 outline-none border-b border-transparent focus:border-primary" />
                                <input value={char.role || ''} onChange={(e) => onUpdateCharacter(char.id, 'role', e.target.value)} placeholder="Role" className="w-full bg-transparent text-[10px] text-neutral-400 outline-none" />
                                <div className="flex items-center gap-1.5">
                                    <input
                                        type="color"
                                        value={char.color || colorForCharacter(char.name) || paletteColorForName(char.name)}
                                        onChange={(e) => {
                                            onUpdateCharacter(char.id, 'color', e.target.value);
                                            setCharacterColor(char.name, e.target.value);
                                        }}
                                        className="w-6 h-5 rounded border border-white/10 bg-transparent cursor-pointer"
                                    />
                                    <span className="text-[9px] text-neutral-500">Script color</span>
                                </div>
                            </div>
                        </div>
                    ))}
                    <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => pickAvatar(e.target.files?.[0])} />
                    {busy === 'avatar' && <div className="text-[10px] text-neutral-400">Cropping avatar…</div>}
                    {error && <div className="text-[10px] text-red-400">{error}</div>}
                </div>

                <div className="px-3 py-2.5 border-b border-white/5 space-y-2">
                    <div className="text-[9px] font-black uppercase tracking-[0.18em] text-neutral-500">Swap roles</div>
                    <div className="text-[10px] text-neutral-500 leading-snug">Swap every mention of two characters in this document and the linked story.</div>
                    <select value={swapA} onChange={(e) => setSwapA(e.target.value)} className="w-full bg-black/30 border border-white/10 rounded-md px-2 py-1.5 text-[11px]">
                        <option value="">Character A…</option>
                        {docCharacters.map((n) => <option key={n} value={n}>{n}</option>)}
                    </select>
                    <select value={swapB} onChange={(e) => setSwapB(e.target.value)} className="w-full bg-black/30 border border-white/10 rounded-md px-2 py-1.5 text-[11px]">
                        <option value="">Character B…</option>
                        {docCharacters.filter((n) => n !== swapA).map((n) => <option key={n} value={n}>{n}</option>)}
                    </select>
                    <button
                        type="button"
                        disabled={!swapA || !swapB || swapA === swapB}
                        onClick={() => onSwapRoles(swapA, swapB)}
                        className="w-full py-1.5 rounded-md text-[10px] font-black border border-white/15 text-neutral-200 hover:bg-white/5 disabled:opacity-40"
                    >
                        Swap A ↔ B in story
                    </button>
                </div>

                <div className="px-3 py-2.5 border-b border-white/5 space-y-2">
                    <div className="text-[9px] font-black uppercase tracking-[0.18em] text-neutral-500">Locations</div>
                    <div className="flex gap-1.5">
                        <input value={locDraft.name} onChange={(e) => setLocDraft({ ...locDraft, name: e.target.value })} placeholder="New location" className="flex-1 bg-black/30 border border-white/10 rounded-md px-2 py-1.5 text-[11px] outline-none focus:border-primary" />
                        <button
                            type="button"
                            disabled={!locDraft.name.trim()}
                            onClick={() => { onCreateLocation(locDraft); setLocDraft({ name: '', description: '' }); }}
                            className="px-2.5 rounded-md text-[10px] font-black bg-amber-500/20 text-amber-300 border border-amber-500/40 disabled:opacity-40"
                        >
                            Add
                        </button>
                    </div>
                    {locations.map((loc) => (
                        <div key={loc.id} className="flex items-center gap-2 rounded-lg border border-white/10 px-2 py-1.5">
                            <input
                                type="color"
                                value={loc.color || colorForLocation(loc.name) || paletteColorForName(loc.name)}
                                onChange={(e) => {
                                    onUpdateLocation(loc.id, 'color', e.target.value);
                                    setLocationColor(loc.name, e.target.value);
                                }}
                                className="w-6 h-5 rounded border border-white/10 bg-transparent cursor-pointer"
                            />
                            <input value={loc.name} onChange={(e) => onUpdateLocation(loc.id, 'name', e.target.value)} className="flex-1 bg-transparent text-[11px] font-semibold text-neutral-100 outline-none" />
                        </div>
                    ))}
                    <div className="text-[9px] font-black uppercase tracking-[0.18em] text-neutral-600 pt-1">Swap locations</div>
                    <select value={locA} onChange={(e) => setLocA(e.target.value)} className="w-full bg-black/30 border border-white/10 rounded-md px-2 py-1.5 text-[11px]">
                        <option value="">Location A…</option>
                        {docLocations.map((n) => <option key={n} value={n}>{n}</option>)}
                    </select>
                    <select value={locB} onChange={(e) => setLocB(e.target.value)} className="w-full bg-black/30 border border-white/10 rounded-md px-2 py-1.5 text-[11px]">
                        <option value="">Location B…</option>
                        {docLocations.filter((n) => n !== locA).map((n) => <option key={n} value={n}>{n}</option>)}
                    </select>
                    <button
                        type="button"
                        disabled={!locA || !locB || locA === locB}
                        onClick={() => onSwapLocations(locA, locB)}
                        className="w-full py-1.5 rounded-md text-[10px] font-black border border-white/15 text-neutral-200 hover:bg-white/5 disabled:opacity-40"
                    >
                        Swap locations in story
                    </button>
                </div>
            </div>
        </div>
    );
}
