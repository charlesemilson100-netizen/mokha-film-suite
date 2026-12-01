import React, { useState } from 'react';
import { Icon } from '../../../components/ui/Icon';
import { durationChoices, modelCaps, providerModels } from '../../../core/cinema/capabilities';
import { CAMERA_FIELDS, CAMERA_PRESETS, NEGATIVE_QUICK } from '../studio/camera';
import { BUILT_IN_PRESETS, RATIO_CHOICES, applyPreset, patchCamera, patchSettings, presetStore, snapshotPreset } from '../studio/settings';
import { Button, Field, Section, SelectField, Toggle, inputCls } from './widgets';

const DIALOGUE_MODES = [
    { value: 'spoken', label: 'Spoken in the clip' },
    { value: 'none', label: 'Leave dialogue out' }
];

const RATIO_SHAPE = { '16:9': [20, 11], '9:16': [11, 20], '1:1': [15, 15], '4:3': [18, 14], '3:4': [14, 18], '21:9': [22, 10], adaptive: [16, 14] };

function RatioButton({ ratio, active, disabled, onClick }) {
    const [w, h] = RATIO_SHAPE[ratio.id] || [16, 14];
    return (
        <button
            type="button"
            disabled={disabled}
            data-testid={`ratio-${ratio.id}`}
            aria-pressed={active}
            title={disabled ? `${ratio.hint}: not available for this model` : ratio.hint}
            onClick={onClick}
            className={`flex flex-col items-center justify-center gap-1 py-1.5 rounded-lg border text-[10px] font-bold ${active ? 'border-rose-500/70 bg-rose-500/15 text-rose-200' : 'border-white/10 text-neutral-400 hover:bg-white/5'} disabled:opacity-25 disabled:cursor-not-allowed`}
        >
            <span style={{ width: w, height: h }} className={`rounded-[2px] border ${active ? 'border-rose-300' : 'border-neutral-500'}`} />
            {ratio.label}
        </button>
    );
}

export function ModelSection({ settings, providers, provider, model, configuredIds, onConnect }) {
    const models = providerModels(provider);
    const caps = modelCaps(model);
    const durations = durationChoices(model);
    const qualityModes = caps.qualityModes || [];
    const ratios = caps.ratios.length ? caps.ratios : ['16:9'];
    return (
        <Section title="Model" icon="Film" id="model">
            <Field label="Provider">
                <select data-testid="provider-select" value={settings.providerId} onChange={(e) => patchSettings({ providerId: e.target.value, modelId: '', quality: '' })} className={inputCls}>
                    {providers.map((p) => <option key={p.id} value={p.id}>{configuredIds.has(p.id) ? '● ' : '○ '}{p.label}</option>)}
                </select>
                <span className="text-[10px] text-neutral-600">{provider ? provider.description : ''}</span>
            </Field>
            {provider && !configuredIds.has(provider.id) && (
                <button type="button" onClick={onConnect} data-testid="connect-hint" className="flex items-center gap-2 text-left text-[11px] text-amber-200 bg-amber-500/10 border border-amber-500/25 rounded-lg px-3 py-2 hover:bg-amber-500/15">
                    <Icon name="Lock" size={13} />Not connected yet. Click to add your key.
                </button>
            )}
            {models.length > 1 && (
                <SelectField label="Model" testId="model-select" value={model ? model.id : ''} onChange={(v) => patchSettings({ modelId: v, quality: '' })} options={models.map((m) => ({ value: m.id, label: m.label }))} placeholder={null} hint={model && model.note} />
            )}
            {qualityModes.length > 0 && (
                <SelectField label="Quality mode" testId="quality-select" value={settings.quality} onChange={(v) => patchSettings({ quality: v })} options={qualityModes.map((q) => ({ value: q.id, label: q.label }))} placeholder="Default" />
            )}
            <Field label="Aspect ratio">
                <div className="grid grid-cols-4 gap-1.5">
                    {RATIO_CHOICES.filter((r) => ratios.includes(r.id) || r.id === settings.ratio).map((r) => (
                        <RatioButton key={r.id} ratio={r} active={settings.ratio === r.id} disabled={!ratios.includes(r.id)} onClick={() => patchSettings({ ratio: r.id })} />
                    ))}
                </div>
            </Field>
            {caps.resolutions.length > 0 && (
                <Field label="Resolution">
                    <div className="flex gap-1.5">
                        {caps.resolutions.map((r) => (
                            <button key={r} type="button" data-testid={`resolution-${r}`} aria-pressed={settings.resolution === r} onClick={() => patchSettings({ resolution: r })} className={`flex-1 py-1.5 rounded-lg border text-[11px] font-bold ${settings.resolution === r ? 'border-rose-500/70 bg-rose-500/15 text-rose-200' : 'border-white/10 text-neutral-400 hover:bg-white/5'}`}>{r}</button>
                        ))}
                    </div>
                </Field>
            )}
            <Field label="Length">
                <div className="flex flex-wrap gap-1.5">
                    {durations.map((d) => (
                        <button key={d} type="button" data-testid={`duration-${d}`} aria-pressed={settings.duration === d} onClick={() => patchSettings({ duration: d })} className={`min-w-[40px] px-2 py-1.5 rounded-lg border text-[11px] font-bold ${settings.duration === d ? 'border-rose-500/70 bg-rose-500/15 text-rose-200' : 'border-white/10 text-neutral-400 hover:bg-white/5'}`}>{d === -1 ? 'Auto' : `${d}s`}</button>
                    ))}
                </div>
            </Field>
            {caps.audio !== 'none' && (
                caps.audio === 'native'
                    ? <div className="text-[11px] text-neutral-500 flex items-center gap-2"><Icon name="Volume2" size={13} className="text-rose-400" />This model always makes sound with the picture.</div>
                    : <Toggle testId="audio-toggle" checked={settings.audio} onChange={(v) => patchSettings({ audio: v })} label="Generate sound" hint="Voices, ambience and effects made together with the video." />
            )}
        </Section>
    );
}

export function OutputSection({ settings, model }) {
    const caps = modelCaps(model);
    const [custom, setCustom] = useState(false);
    const addNegative = (word) => {
        const current = settings.negativePrompt.split(',').map((s) => s.trim()).filter(Boolean);
        if (current.some((c) => c.toLowerCase() === word.toLowerCase())) return;
        patchSettings({ negativePrompt: [...current, word].join(', ') });
    };
    return (
        <Section title="Output" icon="Sliders" id="output" defaultOpen={false}>
            <Field label="Variations" hint="Make several clips from one click. Each one costs the same as a single clip.">
                <div className="flex gap-1.5">
                    {[1, 2, 3, 4].map((n) => (
                        <button key={n} type="button" data-testid={`variations-${n}`} aria-pressed={settings.variations === n} onClick={() => patchSettings({ variations: n })} className={`flex-1 py-1.5 rounded-lg border text-[11px] font-bold ${settings.variations === n ? 'border-rose-500/70 bg-rose-500/15 text-rose-200' : 'border-white/10 text-neutral-400 hover:bg-white/5'}`}>{n}</button>
                    ))}
                </div>
            </Field>
            {caps.seed && (
                <Field label="Seed" hint="Same seed and prompt gives a similar result. Empty means random.">
                    <input data-testid="seed-input" inputMode="numeric" value={settings.seed} onChange={(e) => patchSettings({ seed: e.target.value.replace(/[^0-9]/g, '').slice(0, 10) })} placeholder="Random" className={inputCls} />
                </Field>
            )}
            <Field label="Avoid" hint={caps.negativePrompt ? 'Things you do not want to see.' : 'This model has no separate field, so it is added to the prompt as "Avoid: …".'}>
                <textarea data-testid="negative-input" value={settings.negativePrompt} onChange={(e) => patchSettings({ negativePrompt: e.target.value })} rows={2} className={`${inputCls} resize-y`} placeholder="blurry, extra fingers, watermark" />
            </Field>
            <div className="flex flex-wrap gap-1">
                {(custom ? NEGATIVE_QUICK : NEGATIVE_QUICK.slice(0, 8)).map((word) => (
                    <button key={word} type="button" onClick={() => addNegative(word)} className="px-2 py-0.5 rounded-full border border-white/10 text-[10px] text-neutral-400 hover:text-white hover:bg-white/10">+ {word}</button>
                ))}
                {NEGATIVE_QUICK.length > 8 && <button type="button" onClick={() => setCustom(!custom)} className="px-2 py-0.5 text-[10px] text-rose-300">{custom ? 'Less' : 'More'}</button>}
            </div>
        </Section>
    );
}

export function CameraSection({ settings }) {
    const camera = settings.camera;
    const set = (key) => (value) => patchCamera({ [key]: value });
    const active = Object.values(camera).filter(Boolean).length;
    return (
        <Section title="Camera and lens" icon="Camera" id="camera" right={active ? <span className="text-[10px] font-bold text-rose-300">{active} set</span> : null}>
            <div className="flex flex-wrap gap-1">
                {CAMERA_PRESETS.map((p) => (
                    <button key={p.id} type="button" title={p.description} data-testid={`look-${p.id}`} onClick={() => patchSettings({ camera: { ...camera, ...p.camera }, ratio: p.ratio || settings.ratio })} className="px-2 py-0.5 rounded-full border border-white/10 text-[10px] font-bold text-neutral-300 hover:bg-rose-500/15 hover:border-rose-500/40">{p.name}</button>
                ))}
            </div>
            <div className="grid grid-cols-2 gap-2.5">
                {CAMERA_FIELDS.map((f) => (
                    <SelectField key={f.key} label={f.label} testId={`camera-${f.key}`} value={camera[f.key]} onChange={set(f.key)} options={f.options} />
                ))}
            </div>
            {active > 0 && <Button small onClick={() => patchSettings({ camera: Object.fromEntries(Object.keys(camera).map((k) => [k, ''])) })}><Icon name="RotateCcw" size={12} />Clear camera</Button>}
        </Section>
    );
}

export function SoundSection({ settings, model, characters }) {
    const caps = modelCaps(model);
    const sound = caps.audio !== 'none' && settings.audio;
    const dialogues = settings.dialogues || [];
    const setLine = (index, patch) => patchSettings({ dialogues: dialogues.map((d, i) => (i === index ? { ...d, ...patch } : d)) });
    return (
        <Section title="Sound and dialogue" icon="Mic" id="sound" defaultOpen={false}>
            {!sound && <div className="text-[11px] text-neutral-500">Sound is off for this model or setting, so these are not sent.</div>}
            <Field label="Ambience"><input data-testid="ambience-input" className={inputCls} value={settings.ambience} onChange={(e) => patchSettings({ ambience: e.target.value })} placeholder="Rain on neon signs, distant traffic" /></Field>
            <Field label="Music"><input data-testid="music-input" className={inputCls} value={settings.music} onChange={(e) => patchSettings({ music: e.target.value })} placeholder="Slow synth pulse, tense" /></Field>
            <Field label="Sound effects"><input className={inputCls} value={settings.soundEffects} onChange={(e) => patchSettings({ soundEffects: e.target.value })} placeholder="Footsteps on wet concrete" /></Field>
            <SelectField label="Dialogue" value={settings.dialogueMode} onChange={(v) => patchSettings({ dialogueMode: v || 'spoken' })} options={DIALOGUE_MODES} placeholder={null} />
            {dialogues.map((d, i) => (
                <div key={i} className="flex flex-col gap-1.5 rounded-lg border border-white/10 p-2" data-testid="dialogue-line">
                    <div className="flex gap-1.5">
                        <input list="cinema-characters" className={inputCls} value={d.character} onChange={(e) => setLine(i, { character: e.target.value })} placeholder="Who speaks" />
                        <button type="button" aria-label="Remove line" onClick={() => patchSettings({ dialogues: dialogues.filter((_, j) => j !== i) })} className="px-1.5 text-neutral-500 hover:text-red-300"><Icon name="X" size={13} /></button>
                    </div>
                    <textarea rows={2} className={`${inputCls} resize-y`} value={d.text} onChange={(e) => setLine(i, { text: e.target.value })} placeholder="What they say" />
                    <input className={inputCls} value={d.mood || ''} onChange={(e) => setLine(i, { mood: e.target.value })} placeholder="How (whispered, angry…)" />
                </div>
            ))}
            <datalist id="cinema-characters">{characters.map((c) => <option key={c} value={c} />)}</datalist>
            <Button small onClick={() => patchSettings({ dialogues: [...dialogues, { character: characters[0] || '', text: '', mood: '' }] })} testId="add-dialogue"><Icon name="Plus" size={12} />Add a line</Button>
        </Section>
    );
}

export function PresetsSection({ settings }) {
    const saved = presetStore.useValue();
    const [name, setName] = useState('');
    const all = [...BUILT_IN_PRESETS, ...saved];
    return (
        <Section title="Presets" icon="Save" id="presets" defaultOpen={false}>
            <div className="flex flex-col gap-1">
                {all.map((p) => (
                    <div key={p.id} className="flex items-center gap-2 group">
                        <button type="button" data-testid="preset-apply" onClick={() => patchSettings(applyPreset(settings, p))} className="flex-1 text-left px-2 py-1 rounded-md hover:bg-white/5 min-w-0">
                            <span className="block text-xs font-bold text-neutral-200 truncate">{p.name}</span>
                            {p.description && <span className="block text-[10px] text-neutral-600 truncate">{p.description}</span>}
                        </button>
                        {!p.builtIn && <button type="button" aria-label={`Delete ${p.name}`} onClick={() => presetStore.set((l) => l.filter((x) => x.id !== p.id))} className="p-1 text-neutral-600 hover:text-red-300 opacity-0 group-hover:opacity-100"><Icon name="Trash2" size={12} /></button>}
                    </div>
                ))}
            </div>
            <div className="flex gap-1.5">
                <input data-testid="preset-name" className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="Name this setup" />
                <Button small testId="preset-save" onClick={() => { presetStore.set((l) => [...l, snapshotPreset(name, settings)]); setName(''); }}>Save</Button>
            </div>
        </Section>
    );
}
