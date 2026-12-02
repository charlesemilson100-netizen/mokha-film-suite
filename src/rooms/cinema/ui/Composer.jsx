import React, { useState } from 'react';
import { Icon } from '../../../components/ui/Icon';
import { modelCaps } from '../../../core/cinema/capabilities';
import { elementType } from '../studio/elements';
import { patchSettings } from '../studio/settings';
import { Button } from './widgets';
import FrameSlot from './FrameSlot';
import MentionTextarea from './MentionTextarea';

export default function Composer({ settings, elements, compiled, model, provider, configured, textareaRef, onGenerate, onConnect, onAutoTag, shotLabel, onClearShot, canGenerate }) {
    const caps = modelCaps(model);
    const [showPrompt, setShowPrompt] = useState(false);
    const frames = caps.startFrame || caps.endFrame;
    const count = settings.variations;
    const warnings = settings.prompt.trim() ? compiled.warnings : compiled.warnings.filter((w) => w !== 'Write a prompt first.');

    return (
        <div className="flex flex-col gap-3 p-4" data-testid="composer">
            {shotLabel && (
                <div className="flex items-center gap-2 text-[11px] text-neutral-400">
                    <Icon name="Clapperboard" size={13} className="text-rose-400" />
                    <span>From <b className="text-neutral-200">{shotLabel}</b></span>
                    <button type="button" onClick={onClearShot} className="text-neutral-500 hover:text-white underline">detach</button>
                </div>
            )}
            <MentionTextarea
                ref={textareaRef}
                value={settings.prompt}
                onChange={(prompt) => patchSettings({ prompt })}
                elements={elements}
                minHeight={110}
                placeholder="Describe the shot. Type @ to tag a character, location or reference, like “@Mara walks into @Diner and looks around”."
            />

            <div className="flex flex-wrap items-center gap-1.5 min-h-[24px]" data-testid="mention-chips">
                {compiled.mentioned.length === 0 && <span className="text-[11px] text-neutral-600">No elements tagged yet.</span>}
                {compiled.mentioned.map((el) => (
                    <span key={el.id} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-[11px] font-bold text-neutral-200">
                        <Icon name={elementType(el.type).icon} size={11} className="text-rose-300" />{el.name}
                        <span className="text-neutral-500 font-normal">{el.files.length + (el.url ? 1 : 0)} ref</span>
                    </span>
                ))}
                <button type="button" onClick={onAutoTag} data-testid="auto-tag" className="ml-auto inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-white/10 text-[11px] font-bold text-neutral-400 hover:text-white hover:bg-white/10"><Icon name="Wand2" size={11} />Tag names automatically</button>
            </div>

            {frames && (
                <div className="flex flex-wrap gap-4">
                    <FrameSlot testId="start-frame" label="Start frame" frame={settings.startFrame} onChange={(f) => patchSettings({ startFrame: f })} disabled={!caps.startFrame} disabledReason="This model cannot start from a picture" />
                    <FrameSlot testId="end-frame" label="End frame" frame={settings.endFrame} onChange={(f) => patchSettings({ endFrame: f })} disabled={!caps.endFrame} disabledReason="This model cannot end on a picture" />
                </div>
            )}

            {(warnings.length > 0 || compiled.notes.length > 0) && (
                <ul className="flex flex-col gap-1" data-testid="studio-notes">
                    {warnings.map((w, i) => <li key={`w${i}`} className="flex gap-2 text-[11px] text-amber-200 bg-amber-500/10 border border-amber-500/20 rounded-lg px-2.5 py-1.5"><Icon name="AlertTriangle" size={12} className="mt-0.5 shrink-0" />{w}</li>)}
                    {compiled.notes.map((n, i) => <li key={`n${i}`} className="flex gap-2 text-[11px] text-sky-200 bg-sky-500/10 border border-sky-500/20 rounded-lg px-2.5 py-1.5"><Icon name="Info" size={12} className="mt-0.5 shrink-0" />{n}</li>)}
                </ul>
            )}

            <div className="flex items-center gap-2">
                <Button primary onClick={onGenerate} disabled={!canGenerate} testId="generate">
                    <Icon name={configured ? 'Sparkles' : 'Lock'} size={14} />
                    {configured ? (count > 1 ? `Generate ${count} clips` : 'Generate') : `Connect ${provider ? provider.label : 'a provider'}`}
                </Button>
                <span className="text-[11px] text-neutral-500">{compiled.request.duration > 0 ? `${compiled.request.duration}s` : 'Auto length'} · {compiled.request.ratio}{compiled.request.resolution ? ` · ${compiled.request.resolution}` : ''}</span>
                <button type="button" onClick={() => setShowPrompt(!showPrompt)} data-testid="toggle-final-prompt" className="ml-auto text-[11px] font-bold text-neutral-400 hover:text-white flex items-center gap-1"><Icon name="Eye" size={12} />{showPrompt ? 'Hide' : 'See'} what is sent</button>
            </div>

            {showPrompt && (
                <div className="rounded-xl border border-white/10 bg-black/30 p-3 flex flex-col gap-2" data-testid="final-prompt">
                    <pre className="whitespace-pre-wrap text-[11px] leading-5 text-neutral-300 font-sans">{compiled.prompt || 'Nothing yet.'}</pre>
                    {compiled.references.length > 0 && (
                        <div className="text-[10px] text-neutral-500 border-t border-white/5 pt-2">
                            {compiled.references.map((r) => <div key={`${r.assetId || r.url}-${r.index}-${r.kind}`}>{r.line}</div>)}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
