import React, { useRef, useState } from 'react';
import { Icon } from '../../../components/ui/Icon';
import { projectStore } from '../../../core/projectStore';
import { isHttpUrl, kindFromMime } from '../../../core/cinema/media';
import { ELEMENT_TYPES, elementType, fileFromAsset } from '../studio/elements';
import { slugHandle } from '../studio/mentions';
import { Button, Field, FileThumb, Modal, inputCls, mimeForFile } from './widgets';

const KIND_ACCEPT = { image: 'image/png,image/jpeg,image/webp,image/gif', video: 'video/mp4,video/webm,video/quicktime', audio: 'audio/mpeg,audio/wav,audio/mp4,audio/ogg,audio/aac' };
const SUPPORTED = /^(image\/(png|jpe?g|webp|gif|bmp|avif)|video\/(mp4|webm|quicktime)|audio\/(mpeg|mp3|wav|x-wav|wave|mp4|x-m4a|ogg|aac))$/i;

export default function ElementEditor({ element, isNew, onSave, onDelete, onClose }) {
    const [draft, setDraft] = useState(element);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const input = useRef(null);
    const type = elementType(draft.type);
    const patch = (next) => setDraft((d) => ({ ...d, ...next }));
    const accept = type.accepts.map((k) => KIND_ACCEPT[k]).join(',');

    const addFiles = async (list) => {
        setBusy(true);
        setError('');
        const added = [];
        try {
            for (const file of Array.from(list)) {
                const mime = mimeForFile(file);
                if (!SUPPORTED.test(mime)) { setError(`${file.name} is not a picture, video or sound file the studio can use.`); continue; }
                if (!type.accepts.includes(kindFromMime(mime))) { setError(`A ${type.label.toLowerCase()} takes ${type.accepts.join(' or ')} files, so ${file.name} was skipped.`); continue; }
                const assetId = await projectStore.putAsset(file, mime);
                added.push(fileFromAsset({ assetId, mime, name: file.name }));
            }
        } catch (e) {
            setError(`Could not save the file: ${(e && e.message) || e}`);
        }
        if (added.length) setDraft((d) => ({ ...d, files: [...d.files, ...added.filter((f) => !d.files.some((x) => x.assetId === f.assetId))] }));
        setBusy(false);
    };

    const save = () => {
        const name = draft.name.trim();
        if (!name) { setError('Give it a name first.'); return; }
        if (draft.url && !isHttpUrl(draft.url)) { setError('The public link must start with http:// or https://'); return; }
        onSave({ ...draft, name, handle: draft.handle ? slugHandle(draft.handle) : '' });
    };

    return (
        <Modal
            title={isNew ? 'New element' : `Edit ${element.name}`}
            onClose={onClose}
            width="max-w-xl"
            footer={(
                <>
                    {!isNew && <Button danger onClick={() => onDelete(element)} testId="element-delete"><Icon name="Trash2" size={13} />Delete</Button>}
                    <div className="flex-1" />
                    <Button onClick={onClose}>Cancel</Button>
                    <Button primary onClick={save} testId="element-save" disabled={busy}>Save</Button>
                </>
            )}
        >
            <div className="p-5 flex flex-col gap-4">
                <div className="flex flex-wrap gap-1.5">
                    {ELEMENT_TYPES.map((t) => (
                        <button key={t.id} type="button" onClick={() => patch({ type: t.id })} className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${draft.type === t.id ? 'bg-rose-500/15 text-rose-300 border-rose-500/50' : 'border-white/10 text-neutral-400 hover:text-neutral-200'}`}>
                            <Icon name={t.icon} size={12} />{t.label}
                        </button>
                    ))}
                </div>
                <div className="text-[11px] text-neutral-500 -mt-2">{type.hint}</div>

                <div className="grid grid-cols-2 gap-3">
                    <Field label="Name">
                        <input data-testid="element-name" autoFocus value={draft.name} onChange={(e) => patch({ name: e.target.value })} placeholder="Mara Voss" className={inputCls} />
                    </Field>
                    <Field label="Tag" hint="Type @ in the prompt to use it.">
                        <div className="flex items-center gap-1">
                            <span className="text-rose-400 font-black">@</span>
                            <input data-testid="element-handle" value={draft.handle} onChange={(e) => patch({ handle: e.target.value.replace(/[^A-Za-z0-9_]/g, '') })} placeholder={slugHandle(draft.name)} className={inputCls} />
                        </div>
                    </Field>
                </div>

                <Field label="Description" hint="Looks, clothes, mood. It is added to the prompt whenever you tag this element.">
                    <textarea data-testid="element-description" value={draft.description} onChange={(e) => patch({ description: e.target.value })} rows={3} className={`${inputCls} resize-y`} placeholder="Tall woman in her 30s, short silver hair, red leather coat" />
                </Field>

                <div className="flex flex-col gap-2">
                    <div className="flex items-center gap-2">
                        <span className="text-[10px] font-bold text-neutral-500 flex-1">Files ({type.accepts.join(', ')})</span>
                        <Button small onClick={() => input.current && input.current.click()} disabled={busy} testId="element-add-files"><Icon name="Upload" size={12} />{busy ? 'Saving…' : 'Add files'}</Button>
                    </div>
                    <input ref={input} data-testid="element-file-input" type="file" multiple accept={accept} className="hidden" onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }} />
                    {draft.files.length === 0 ? (
                        <div
                            onDragOver={(e) => e.preventDefault()}
                            onDrop={(e) => { e.preventDefault(); addFiles(e.dataTransfer.files); }}
                            className="rounded-xl border border-dashed border-white/15 py-5 text-center text-[11px] text-neutral-500"
                        >
                            Drop files here. More than one picture of a character from different sides works best.
                        </div>
                    ) : (
                        <div className="flex flex-wrap gap-2" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); addFiles(e.dataTransfer.files); }}>
                            {draft.files.map((f) => (
                                <div key={f.assetId} className="relative group">
                                    <FileThumb file={f} size={64} />
                                    <button type="button" aria-label={`Remove ${f.name}`} onClick={() => patch({ files: draft.files.filter((x) => x.assetId !== f.assetId) })} className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-black border border-white/20 text-neutral-300 hidden group-hover:flex items-center justify-center"><Icon name="X" size={9} /></button>
                                    <div className="text-[9px] text-neutral-500 w-16 truncate mt-0.5">{f.name}</div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {(type.accepts.includes('video') || draft.type === 'video') && (
                    <Field label="Public link (optional)" hint="Some providers, like Seedance, only take a video as a public web link. Paste it here.">
                        <input data-testid="element-url" value={draft.url} onChange={(e) => patch({ url: e.target.value })} placeholder="https://…/clip.mp4" className={inputCls} />
                    </Field>
                )}
                {error && <div role="alert" className="text-[11px] text-red-300 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">{error}</div>}
            </div>
        </Modal>
    );
}
