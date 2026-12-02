import React, { useMemo, useState } from 'react';
import { Icon } from '../../../components/ui/Icon';
import { VideoBridge } from '../../../engine/llm';
import { listVideoProviders } from '../../../core/videoProviders';
import { CUSTOM_PREFIX, CUSTOM_TEMPLATES, blankCustomDef } from '../../../core/cinema/providers/custom';
import { TEMPLATE_VARIABLES } from '../../../core/cinema/template';
import { loadConnections, saveCustomProviders, saveProviderConfig, clearProviderConfig } from '../../../core/cinema/connections';
import { Button, Field, Modal, Toggle, inputCls, orderProviders } from './widgets';

const LEGACY_FIELDS = [{ key: 'apiKey', label: 'API key', secret: true, placeholder: 'Paste your key' }];

function SecretInput({ value, onChange, placeholder, multiline, testId }) {
    const [shown, setShown] = useState(false);
    if (multiline) {
        return <textarea data-testid={testId} rows={4} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} spellCheck={false} className={`${inputCls} font-mono resize-y`} />;
    }
    return (
        <div className="flex gap-1.5">
            <input data-testid={testId} type={shown ? 'text' : 'password'} autoComplete="off" spellCheck={false} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={`${inputCls} font-mono`} />
            <button type="button" aria-label={shown ? 'Hide key' : 'Show key'} onClick={() => setShown(!shown)} className="px-2 rounded-lg border border-white/10 text-neutral-400 hover:text-white"><Icon name="Eye" size={13} /></button>
        </div>
    );
}

function ProviderForm({ provider, draft, onChange }) {
    const fields = provider.connectionFields && provider.connectionFields.length ? provider.connectionFields : LEGACY_FIELDS;
    const [advanced, setAdvanced] = useState(false);
    const main = fields.filter((f) => !f.advanced);
    const extra = fields.filter((f) => f.advanced);
    const render = (f) => (
        <Field key={f.key} label={f.label} hint={f.help}>
            {f.secret
                ? <SecretInput testId={`conn-${provider.id}-${f.key}`} multiline={f.multiline} value={draft[f.key] || ''} onChange={(v) => onChange({ ...draft, [f.key]: v })} placeholder={f.placeholder} />
                : <input data-testid={`conn-${provider.id}-${f.key}`} className={inputCls} value={draft[f.key] || ''} onChange={(e) => onChange({ ...draft, [f.key]: e.target.value })} placeholder={f.placeholder} />}
        </Field>
    );
    return (
        <div className="flex flex-col gap-3">
            <p className="text-xs text-neutral-400 leading-relaxed">{provider.keyHelp || provider.description}</p>
            {provider.keyUrl && <a href={provider.keyUrl} target="_blank" rel="noreferrer" className="text-[11px] font-bold text-rose-300 hover:underline w-fit">Open the page where you get a key</a>}
            {main.map(render)}
            {extra.length > 0 && (
                <>
                    <button type="button" onClick={() => setAdvanced(!advanced)} className="text-[11px] font-bold text-neutral-500 hover:text-neutral-300 text-left w-fit">{advanced ? 'Hide advanced' : 'Advanced options'}</button>
                    {advanced && extra.map(render)}
                </>
            )}
        </div>
    );
}

const PATH_FIELDS = [
    ['idPath', 'Where is the job id in the answer?', 'id'],
    ['pollUrlPath', 'Where is a status link in the answer? (optional)', 'urls.get'],
    ['statusPath', 'Where is the status?', 'status'],
    ['doneValues', 'Status values that mean finished', 'succeeded, completed'],
    ['failedValues', 'Status values that mean failed', 'failed, error'],
    ['resultUrlPath', 'Where is the result link? (optional)', 'response_url'],
    ['videoUrlPath', 'Where is the video link?', 'video_url'],
    ['videoBase64Path', 'Or where is the video as base64? (optional)', 'data.0.b64'],
    ['errorPath', 'Where is the error message?', 'error.message']
];

function CallEditor({ title, value, onChange, withBody }) {
    const v = value || { method: 'POST', url: '', headers: '', body: '' };
    const set = (patch) => onChange({ ...v, ...patch });
    return (
        <div className="flex flex-col gap-2 rounded-xl border border-white/10 p-3">
            <div className="text-[10px] font-black uppercase tracking-widest text-neutral-500">{title}</div>
            <div className="flex gap-1.5">
                <select className={`${inputCls} !w-24`} value={v.method} onChange={(e) => set({ method: e.target.value })}>{['POST', 'GET', 'PUT'].map((m) => <option key={m}>{m}</option>)}</select>
                <input className={`${inputCls} font-mono`} value={v.url} onChange={(e) => set({ url: e.target.value })} placeholder="{{baseUrl}}/videos" />
            </div>
            <textarea rows={2} className={`${inputCls} font-mono resize-y`} value={v.headers} onChange={(e) => set({ headers: e.target.value })} placeholder="Authorization: Bearer {{apiKey}}" />
            {withBody && <textarea rows={7} className={`${inputCls} font-mono resize-y`} value={v.body} onChange={(e) => set({ body: e.target.value })} placeholder='{ "prompt": {{prompt|json}} }' />}
        </div>
    );
}

function CustomEditor({ def, onChange, apiKey, onKey, onRemove }) {
    const set = (patch) => onChange({ ...def, ...patch });
    const caps = def.capabilities || {};
    const setCaps = (patch) => set({ capabilities: { ...caps, ...patch } });
    const [vars, setVars] = useState(false);
    return (
        <div className="flex flex-col gap-3" data-testid="custom-editor">
            <p className="text-xs text-neutral-400 leading-relaxed">Connect any video service that has a web API. Fill in how to start a video and how to read the result. Words in double braces, like {'{{prompt}}'}, are replaced for every render.</p>
            <div className="grid grid-cols-2 gap-3">
                <Field label="Name"><input data-testid="custom-name" className={inputCls} value={def.name} onChange={(e) => set({ name: e.target.value })} /></Field>
                <Field label="Start from a template">
                    <select data-testid="custom-template" className={inputCls} value="" onChange={(e) => { const t = CUSTOM_TEMPLATES.find((x) => x.id === e.target.value); if (t) set({ ...JSON.parse(JSON.stringify(t.def)) }); }}>
                        <option value="">Choose…</option>
                        {CUSTOM_TEMPLATES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                    </select>
                </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
                <Field label="API address"><input data-testid="custom-baseurl" className={`${inputCls} font-mono`} value={def.baseUrl || ''} onChange={(e) => set({ baseUrl: e.target.value })} placeholder="https://api.example.com/v1" /></Field>
                <Field label="Model names (comma separated)"><input data-testid="custom-models" className={inputCls} value={def.models || ''} onChange={(e) => set({ models: e.target.value })} /></Field>
            </div>
            <Field label="API key"><SecretInput testId="custom-apikey" value={apiKey} onChange={onKey} placeholder="Used as {{apiKey}}" /></Field>
            <Field label="How does it answer?">
                <select data-testid="custom-mode" className={inputCls} value={def.mode} onChange={(e) => set({ mode: e.target.value })}>
                    <option value="async">Starts a job, then I check until it is ready</option>
                    <option value="sync">One call returns the video</option>
                </select>
            </Field>
            <CallEditor title="1. Start the video" value={def.submit} onChange={(submit) => set({ submit })} withBody />
            {def.mode === 'async' && <CallEditor title="2. Check progress" value={def.poll} onChange={(poll) => set({ poll })} />}
            <div className="grid grid-cols-2 gap-3">
                {PATH_FIELDS.filter(([key]) => def.mode === 'async' || ['videoUrlPath', 'videoBase64Path', 'errorPath'].includes(key)).map(([key, label, ph]) => (
                    <Field key={key} label={label}><input data-testid={`custom-${key}`} className={`${inputCls} font-mono`} value={def[key] || ''} onChange={(e) => set({ [key]: e.target.value })} placeholder={ph} /></Field>
                ))}
            </div>
            <div className="rounded-xl border border-white/10 p-3 flex flex-col gap-3">
                <div className="text-[10px] font-black uppercase tracking-widest text-neutral-500">What it can do</div>
                <div className="grid grid-cols-3 gap-3">
                    <Field label="Lengths (s)"><input className={inputCls} value={caps.durations || ''} onChange={(e) => setCaps({ durations: e.target.value })} placeholder="5, 10" /></Field>
                    <Field label="Ratios"><input className={inputCls} value={caps.ratios || ''} onChange={(e) => setCaps({ ratios: e.target.value })} placeholder="16:9, 9:16" /></Field>
                    <Field label="Resolutions"><input className={inputCls} value={caps.resolutions || ''} onChange={(e) => setCaps({ resolutions: e.target.value })} placeholder="720p, 1080p" /></Field>
                    <Field label="Max reference images"><input className={inputCls} inputMode="numeric" value={caps.maxImages ?? 0} onChange={(e) => setCaps({ maxImages: e.target.value.replace(/\D/g, '') })} /></Field>
                    <Field label="Max reference videos"><input className={inputCls} inputMode="numeric" value={caps.maxVideos ?? 0} onChange={(e) => setCaps({ maxVideos: e.target.value.replace(/\D/g, '') })} /></Field>
                    <Field label="Max reference audio"><input className={inputCls} inputMode="numeric" value={caps.maxAudios ?? 0} onChange={(e) => setCaps({ maxAudios: e.target.value.replace(/\D/g, '') })} /></Field>
                </div>
                <div className="grid grid-cols-2 gap-2">
                    <Toggle checked={!!caps.startFrame} onChange={(v) => setCaps({ startFrame: v })} label="Takes a start frame" />
                    <Toggle checked={!!caps.endFrame} onChange={(v) => setCaps({ endFrame: v })} label="Takes an end frame" />
                    <Toggle checked={!!caps.audio} onChange={(v) => setCaps({ audio: v })} label="Makes sound" />
                    <Toggle checked={!!caps.negativePrompt} onChange={(v) => setCaps({ negativePrompt: v })} label="Has an avoid field" />
                    <Toggle checked={!!caps.seed} onChange={(v) => setCaps({ seed: v })} label="Takes a seed" />
                </div>
            </div>
            <button type="button" onClick={() => setVars(!vars)} className="text-[11px] font-bold text-neutral-500 hover:text-neutral-300 text-left w-fit">{vars ? 'Hide' : 'Show'} the words you can use</button>
            {vars && (
                <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[11px]">
                    {TEMPLATE_VARIABLES.map(([name, text]) => <div key={name}><code className="text-rose-300">{`{{${name}}}`}</code> <span className="text-neutral-500">{text}</span></div>)}
                    <div className="col-span-2 text-neutral-500 mt-1">Add <code className="text-rose-300">|json</code> to put the value in as JSON, for example <code className="text-rose-300">{'{{prompt|json}}'}</code>.</div>
                </div>
            )}
            <div><Button danger small onClick={onRemove} testId="custom-remove"><Icon name="Trash2" size={12} />Remove this API</Button></div>
        </div>
    );
}

export default function ConnectionsDialog({ onClose, initialId, onSaved }) {
    const [state] = useState(() => loadConnections());
    const providers = useMemo(() => orderProviders(listVideoProviders().filter((p) => !p.custom)), []);
    const [config, setConfig] = useState(() => JSON.parse(JSON.stringify(state.config || {})));
    const [customs, setCustoms] = useState(() => JSON.parse(JSON.stringify(state.custom || [])));
    const [legacy, setLegacy] = useState(() => ({ ...((VideoBridge.loadSettings().keys) || {}) }));
    const [selected, setSelected] = useState(initialId || (providers[0] && providers[0].id));

    const isCustom = String(selected || '').startsWith(CUSTOM_PREFIX);
    const provider = providers.find((p) => p.id === selected);
    const customDef = customs.find((c) => c.id === selected);
    const hasKey = (id) => !!((config[id] && config[id].apiKey) || legacy[id]);

    const isLegacy = (p) => !(p.connectionFields && p.connectionFields.length);
    const draftFor = (p) => (isLegacy(p) ? { apiKey: legacy[p.id] || '' } : (config[p.id] || {}));
    const setDraft = (p, next) => {
        if (isLegacy(p)) setLegacy((l) => ({ ...l, [p.id]: next.apiKey || '' }));
        else setConfig((c) => ({ ...c, [p.id]: next }));
    };

    const addCustom = () => {
        const def = blankCustomDef();
        setCustoms((c) => [...c, def]);
        setSelected(def.id);
    };

    const save = () => {
        providers.forEach((p) => {
            if (isLegacy(p)) return;
            const values = config[p.id] || {};
            const clean = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v]).filter(([, v]) => v !== '' && v !== undefined));
            if (Object.keys(clean).length) { clearProviderConfig(p.id); saveProviderConfig(p.id, clean); } else clearProviderConfig(p.id);
        });
        customs.forEach((c) => {
            const values = config[c.id] || {};
            const key = (values.apiKey || '').trim();
            clearProviderConfig(c.id);
            if (key) saveProviderConfig(c.id, { apiKey: key });
        });
        Object.keys(state.config || {}).filter((id) => id.startsWith(CUSTOM_PREFIX) && !customs.some((c) => c.id === id)).forEach(clearProviderConfig);
        const settings = VideoBridge.loadSettings();
        const keys = { ...(settings.keys || {}) };
        providers.filter(isLegacy).forEach((p) => { const k = (legacy[p.id] || '').trim(); if (k) keys[p.id] = k; else delete keys[p.id]; });
        VideoBridge.saveSettings({ ...settings, keys });
        saveCustomProviders(customs);
        if (onSaved) onSaved();
        onClose();
    };

    return (
        <Modal
            title="Connections"
            onClose={onClose}
            width="max-w-4xl"
            footer={(<><span className="text-[11px] text-neutral-500 flex-1 flex items-center gap-1.5"><Icon name="Lock" size={12} />Keys stay on this computer and are only sent to the service you pick.</span><Button onClick={onClose}>Cancel</Button><Button primary onClick={save} testId="connections-save">Save</Button></>)}
        >
            <div className="flex min-h-[420px]">
                <nav className="w-52 shrink-0 border-r border-white/10 py-2 flex flex-col" aria-label="Providers">
                    {providers.map((p) => (
                        <button key={p.id} type="button" data-testid={`conn-tab-${p.id}`} onClick={() => setSelected(p.id)} className={`flex items-center gap-2 px-4 py-2 text-left text-xs font-bold ${selected === p.id ? 'bg-rose-500/10 text-rose-200' : 'text-neutral-300 hover:bg-white/5'}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${hasKey(p.id) ? 'bg-emerald-400' : 'bg-neutral-700'}`} />
                            <span className="flex-1 truncate">{p.label}</span>
                        </button>
                    ))}
                    <div className="px-4 pt-3 pb-1 text-[10px] font-black uppercase tracking-widest text-neutral-600">Custom</div>
                    {customs.map((c) => (
                        <button key={c.id} type="button" data-testid={`conn-tab-${c.id}`} onClick={() => setSelected(c.id)} className={`flex items-center gap-2 px-4 py-2 text-left text-xs font-bold ${selected === c.id ? 'bg-rose-500/10 text-rose-200' : 'text-neutral-300 hover:bg-white/5'}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${c.submit && c.submit.url ? 'bg-emerald-400' : 'bg-neutral-700'}`} />
                            <span className="flex-1 truncate">{c.name || 'Custom API'}</span>
                        </button>
                    ))}
                    <button type="button" data-testid="add-custom-api" onClick={addCustom} className="flex items-center gap-2 px-4 py-2 text-left text-xs font-bold text-rose-300 hover:bg-white/5"><Icon name="Plus" size={12} />Add custom API</button>
                </nav>
                <div className="flex-1 min-w-0 p-5">
                    {provider && (
                        <>
                            <h3 className="text-base font-black mb-3">{provider.label}</h3>
                            <ProviderForm key={provider.id} provider={provider} draft={draftFor(provider)} onChange={(next) => setDraft(provider, next)} />
                        </>
                    )}
                    {isCustom && customDef && (
                        <CustomEditor
                            key={customDef.id}
                            def={customDef}
                            onChange={(next) => setCustoms((list) => list.map((c) => (c.id === next.id ? next : c)))}
                            apiKey={(config[customDef.id] && config[customDef.id].apiKey) || ''}
                            onKey={(v) => setConfig((c) => ({ ...c, [customDef.id]: { ...(c[customDef.id] || {}), apiKey: v } }))}
                            onRemove={() => { setCustoms((list) => list.filter((c) => c.id !== customDef.id)); setSelected(providers[0] && providers[0].id); }}
                        />
                    )}
                </div>
            </div>
        </Modal>
    );
}
