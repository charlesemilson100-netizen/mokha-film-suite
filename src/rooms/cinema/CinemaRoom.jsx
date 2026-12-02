import React, { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Icon } from '../../components/ui/Icon';
import { BRAND } from '../../data/brand';
import { VideoBridge } from '../../engine/llm';
import { getVideoProvider, isFinished, listVideoProviders } from '../../core/videoProviders';
import { durationChoices, findModel, modelCaps } from '../../core/cinema/capabilities';
import { getConnectionsSnapshot, subscribeConnections } from '../../core/cinema/connections';
import '../../core/cinema/providers';
import { getRenders, subscribeRenders } from './renderHistory';
import { compileStudioPrompt } from './studio/compile';
import { elementStore, syncFromLibraries } from './studio/elements';
import { autoTag } from './studio/mentions';
import { applyPreset, patchSettings, settingsStore } from './studio/settings';
import { resumePendingRenders, startRender } from './studio/runner';
import { settingsFromShot, shotLabel, studioShots } from './studio/shots';
import Composer from './ui/Composer';
import ConnectionsDialog from './ui/ConnectionsDialog';
import ElementsPanel from './ui/ElementsPanel';
import RenderGallery from './ui/RenderGallery';
import { CameraSection, ModelSection, OutputSection, PresetsSection, SoundSection } from './ui/SettingsPanel';
import { Button, orderProviders } from './ui/widgets';

const closest = (value, list) => list.reduce((best, item) => (Math.abs(item - value) < Math.abs(best - value) ? item : best), list[0]);

// Keeps the chosen provider, model, ratio, resolution and length valid for each other.
function fitSettings(settings, providers, configuredIds) {
    const patch = {};
    let provider = providers.find((p) => p.id === settings.providerId);
    if (!provider) {
        provider = providers.find((p) => configuredIds.has(p.id)) || providers[0];
        if (!provider) return patch;
        patch.providerId = provider.id;
    }
    const model = findModel(provider, settings.modelId);
    if (!model) return patch;
    if (model.id !== settings.modelId) patch.modelId = model.id;
    const caps = modelCaps(model);
    if (settings.quality && !(caps.qualityModes || []).some((q) => q.id === settings.quality)) patch.quality = '';
    if (caps.ratios.length && !caps.ratios.includes(settings.ratio)) patch.ratio = caps.ratios[0];
    if (caps.resolutions.length && !caps.resolutions.includes(settings.resolution)) patch.resolution = caps.resolutions.includes('720p') ? '720p' : caps.resolutions[0];
    const lengths = durationChoices(model);
    if (lengths.length && !lengths.includes(settings.duration)) patch.duration = closest(settings.duration, lengths.filter((d) => d > 0).length ? lengths.filter((d) => d > 0) : lengths);
    return patch;
}

export default function CinemaRoom({ params = {}, onClose, context = {} }) {
    const settings = settingsStore.useValue();
    const elements = elementStore.useValue();
    const jobs = useSyncExternalStore(subscribeRenders, getRenders, getRenders);
    const connections = useSyncExternalStore(subscribeConnections, getConnectionsSnapshot, getConnectionsSnapshot);
    const [connVersion, setConnVersion] = useState(0);
    const [connectOpen, setConnectOpen] = useState(null);
    const [tab, setTab] = useState('shots');
    const textareaRef = useRef(null);

    const toast = useCallback((message, type) => { if (context.addToast) context.addToast(message, type); }, [context]);

    // Custom APIs re-register when connections change, so the list is rebuilt then.
    const providers = useMemo(() => orderProviders(listVideoProviders()), [connections]);
    const configuredIds = useMemo(() => {
        const legacy = VideoBridge.loadSettings();
        return new Set(providers.filter((p) => { try { return p.isConfigured(legacy); } catch (_) { return false; } }).map((p) => p.id));
    }, [providers, connections, connVersion]);

    const provider = getVideoProvider(settings.providerId) || providers[0] || null;
    const model = provider ? findModel(provider, settings.modelId) : null;
    const configured = !!provider && configuredIds.has(provider.id);

    useEffect(() => { resumePendingRenders(); }, []);

    useEffect(() => {
        const patch = fitSettings(settings, providers, configuredIds);
        if (Object.keys(patch).length) patchSettings(patch);
    }, [settings, providers, configuredIds]);

    useEffect(() => {
        if (params.prompt) patchSettings({ prompt: String(params.prompt), shotKey: '' });
    }, [params.prompt]);

    const characters = context.globalCharacters;
    const locations = context.globalLocations;
    const voices = context.globalVoiceStyles;
    useEffect(() => {
        if (settings.includeLibrary === false) return;
        const next = syncFromLibraries(elementStore.get(), { characters: characters || [], locations: locations || [], voices: voices || [] });
        if (next !== elementStore.get()) elementStore.set(next);
    }, [characters, locations, voices, settings.includeLibrary]);

    const project = (context.projects || []).find((p) => p.id === (params.projectId || context.activeProjectId));
    const shots = useMemo(() => studioShots(project, context.compileShotPrompt), [project, context.compileShotPrompt]);
    const currentShot = shots.find((s) => s.key === settings.shotKey) || null;

    const compiled = useMemo(() => compileStudioPrompt({ text: settings.prompt, elements, settings, model, dialogues: settings.dialogues }), [settings, elements, model]);
    const usedIds = useMemo(() => new Set(compiled.mentioned.map((e) => e.id)), [compiled]);
    const characterNames = useMemo(() => elements.filter((e) => e.type === 'character').map((e) => e.name), [elements]);
    const running = jobs.filter((j) => !isFinished(j.status)).length;

    const canGenerate = !!provider && (!configured || !!settings.prompt.trim());

    const generate = () => {
        if (!provider) return;
        if (!configured) { setConnectOpen(provider.id); return; }
        if (!settings.prompt.trim()) { toast('Write a prompt first.', 'warning'); return; }
        const count = settings.variations;
        const label = currentShot ? shotLabel(currentShot) : '';
        for (let i = 0; i < count; i += 1) {
            startRender({ provider, model, compiled, settings, label: count > 1 ? `${label ? `${label} · ` : ''}Take ${i + 1}` : label, seedOffset: i });
        }
        toast(count > 1 ? `Started ${count} clips` : 'Render started', 'success');
    };

    const loadShot = (shot) => patchSettings(settingsFromShot(shot, settings, { autoTag: settings.autoTag ? autoTag : null, elements }));

    const generateAll = async () => {
        if (!provider || !configured) { setConnectOpen(provider ? provider.id : null); return; }
        const usable = shots.filter((s) => (s.override || s.subject || s.editorPrompt));
        if (!usable.length) { toast('This project has no shots with a description yet.', 'warning'); return; }
        const ok = context.confirm ? await context.confirm(`Render ${usable.length} shot${usable.length === 1 ? '' : 's'} with ${provider.label}? Each clip is billed by your provider.`, { confirmLabel: 'Start rendering', confirmClass: 'bg-rose-500 hover:bg-rose-400 text-white' }) : true;
        if (!ok) return;
        usable.forEach((shot) => {
            const patch = settingsFromShot(shot, settings, { autoTag: settings.autoTag ? autoTag : null, elements });
            const shotSettings = { ...settings, ...patch, startFrame: null, endFrame: null, variations: 1 };
            const out = compileStudioPrompt({ text: shotSettings.prompt, elements, settings: shotSettings, model, dialogues: shotSettings.dialogues });
            startRender({ provider, model, compiled: out, settings: shotSettings, label: shotLabel(shot) });
        });
        toast(`Started ${usable.length} renders`, 'success');
    };

    const onFrame = (picture) => {
        if (!modelCaps(model).startFrame) { toast('This model cannot start from a picture. Pick one that can, then use Continue again.', 'warning'); return; }
        patchSettings({ startFrame: picture });
        toast('Last frame is now the start frame of your next clip.', 'success');
    };

    const reuse = (job) => patchSettings(applyPreset(settings, { settings: { ...job.settingsSnapshot } }));

    const insertElement = (element) => {
        if (textareaRef.current) textareaRef.current.insertAtCursor(`@${element.handle}`);
        else patchSettings({ prompt: `${settings.prompt} @${element.handle} `.trimStart() });
    };

    const tagNames = () => {
        const tagged = autoTag(settings.prompt, elements);
        if (tagged === settings.prompt) toast('No element names found in the prompt.', 'info');
        else patchSettings({ prompt: tagged });
    };

    return (
        <div
            className="flex-1 flex flex-col min-h-0 bg-[#0b0d12] text-neutral-200"
            data-cinema-room="true"
            onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); generate(); } }}
        >
            <header className="h-14 shrink-0 flex items-center gap-3 px-4 border-b border-white/10 bg-[#0f1218]">
                <button type="button" onClick={onClose} className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold text-neutral-300 hover:bg-white/10"><Icon name="ArrowLeft" size={14} />Back</button>
                <div className="flex items-center gap-2">
                    <Icon name="Clapperboard" size={18} className="text-rose-500" />
                    <h1 className="text-sm font-black tracking-wide">Cinema Room</h1>
                </div>
                {running > 0 && <span data-testid="running-count" className="text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">{running} rendering</span>}
                <div className="flex-1" />
                <div className="text-[11px] text-neutral-500">{project ? project.name : 'No project selected'} · {BRAND.byline}</div>
                <Button small onClick={() => setConnectOpen(provider ? provider.id : true)} testId="open-connections"><Icon name="Link" size={12} />Connections</Button>
            </header>

            <div className="flex-1 flex min-h-0">
                <aside className="w-[290px] shrink-0 border-r border-white/10 bg-[#0f1218] flex flex-col min-h-0">
                    <div className="flex border-b border-white/10" role="tablist">
                        {[['shots', 'Shots', 'ListVideo'], ['elements', `Elements${elements.length ? ` (${elements.length})` : ''}`, 'Users']].map(([id, label, icon]) => (
                            <button key={id} type="button" role="tab" aria-selected={tab === id} data-testid={`tab-${id}`} onClick={() => setTab(id)} className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 text-[11px] font-black uppercase tracking-wider border-b-2 ${tab === id ? 'border-rose-500 text-rose-300' : 'border-transparent text-neutral-500 hover:text-neutral-300'}`}>
                                <Icon name={icon} size={12} />{label}
                            </button>
                        ))}
                    </div>
                    {tab === 'shots' ? (
                        <div className="flex-1 flex flex-col min-h-0">
                            <div className="flex-1 overflow-y-auto custom-scrollbar" data-testid="shot-list">
                                {shots.length === 0 && <div className="p-4 text-xs text-neutral-500 leading-relaxed">This project has no shots yet. Write a prompt on the right, or add shots in the editor and they show up here with their camera choices.</div>}
                                {shots.map((shot) => (
                                    <button key={shot.key} type="button" data-testid="shot-item" onClick={() => loadShot(shot)} className={`w-full text-left px-4 py-2.5 border-b border-white/5 hover:bg-white/5 ${shot.key === settings.shotKey ? 'bg-rose-500/10' : ''}`}>
                                        <div className="text-[10px] font-bold text-neutral-500">{shotLabel(shot)}</div>
                                        <div className="text-xs text-neutral-300 line-clamp-2">{shot.subject || shot.editorPrompt || 'Empty shot'}</div>
                                    </button>
                                ))}
                            </div>
                            {shots.length > 0 && <div className="p-3 border-t border-white/5"><Button small className="w-full" onClick={generateAll} testId="generate-all"><Icon name="Film" size={12} />Render all shots</Button></div>}
                        </div>
                    ) : (
                        <ElementsPanel elements={elements} onInsert={insertElement} usedIds={usedIds} confirm={context.confirm} />
                    )}
                </aside>

                <main className="flex-1 min-w-0 overflow-y-auto custom-scrollbar flex flex-col">
                    <Composer
                        settings={settings}
                        elements={elements}
                        compiled={compiled}
                        model={model}
                        provider={provider}
                        configured={configured}
                        canGenerate={canGenerate}
                        textareaRef={textareaRef}
                        onGenerate={generate}
                        onConnect={() => setConnectOpen(provider ? provider.id : true)}
                        onAutoTag={tagNames}
                        shotLabel={currentShot ? shotLabel(currentShot) : ''}
                        onClearShot={() => patchSettings({ shotKey: '' })}
                    />
                    <div className="px-4 pb-2 pt-1 text-[10px] font-black uppercase tracking-widest text-neutral-500 border-t border-white/5">Renders</div>
                    <RenderGallery jobs={jobs} onReuse={reuse} onFrame={onFrame} toast={toast} />
                </main>

                <aside className="w-[330px] shrink-0 border-l border-white/10 bg-[#0f1218] overflow-y-auto custom-scrollbar" data-testid="settings-panel">
                    <ModelSection settings={settings} providers={providers} provider={provider} model={model} configuredIds={configuredIds} onConnect={() => setConnectOpen(provider ? provider.id : true)} />
                    <CameraSection settings={settings} />
                    <SoundSection settings={settings} model={model} characters={characterNames} />
                    <OutputSection settings={settings} model={model} />
                    <PresetsSection settings={settings} />
                    <div className="p-4 text-[10px] text-neutral-600 leading-relaxed">
                        Include the editor library in prompts
                        <button type="button" role="switch" aria-checked={settings.includeLibrary !== false} onClick={() => patchSettings({ includeLibrary: settings.includeLibrary === false })} className="ml-2 underline text-neutral-400">{settings.includeLibrary === false ? 'Off' : 'On'}</button>
                        <div>Tagged elements add their description to the prompt and their files as references.</div>
                    </div>
                </aside>
            </div>

            {connectOpen && (
                <ConnectionsDialog
                    initialId={typeof connectOpen === 'string' ? connectOpen : undefined}
                    onClose={() => setConnectOpen(null)}
                    onSaved={() => { setConnVersion((v) => v + 1); toast('Connections saved', 'success'); }}
                />
            )}
        </div>
    );
}
