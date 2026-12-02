// Swap character or location names across story text without A↔B collisions.

export function escapeRegExp(value) {
    return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function applyCase(sample, target) {
    const t = String(target || '');
    const s = String(sample || '');
    if (!s) return t;
    if (s === s.toUpperCase() && /[A-Z]/.test(s)) return t.toUpperCase();
    if (s === s.toLowerCase()) return t.toLowerCase();
    return t.charAt(0).toUpperCase() + t.slice(1);
}

/** Two-pass whole-word swap that preserves each match's casing. */
export function swapNamesInText(text, nameA, nameB) {
    const a = String(nameA || '').trim();
    const b = String(nameB || '').trim();
    if (!text || !a || !b || a.toUpperCase() === b.toUpperCase()) return text;
    const marks = [];
    let out = String(text).replace(new RegExp(`\\b${escapeRegExp(a)}\\b`, 'gi'), (match) => {
        const id = marks.length;
        marks.push(applyCase(match, b));
        return `\uE000${id}\uE001`;
    });
    out = out.replace(new RegExp(`\\b${escapeRegExp(b)}\\b`, 'gi'), (match) => applyCase(match, a));
    out = out.replace(/\uE000(\d+)\uE001/g, (_, id) => marks[Number(id)] || '');
    return out;
}

function swapField(value, a, b) {
    if (value == null || value === '') return value;
    return swapNamesInText(String(value), a, b);
}

function swapCueName(value, a, b) {
    const text = String(value || '').trim();
    if (!text) return value;
    const up = text.toUpperCase();
    if (up === String(a).trim().toUpperCase()) return String(b).trim();
    if (up === String(b).trim().toUpperCase()) return String(a).trim();
    return swapField(value, a, b);
}

export function swapInExportDoc(doc, kind, nameA, nameB) {
    if (!doc) return doc;
    return {
        ...doc,
        blocks: (doc.blocks || []).map((block) => {
            if (kind === 'character') {
                if (block.type === 'character') {
                    const swapped = swapCueName(block.text, nameA, nameB);
                    return { ...block, text: String(swapped || '').toUpperCase() };
                }
                if (['action', 'dialogue', 'note', 'parenthetical', 'shotPrompt', 'shotMeta', 'title'].includes(block.type)) {
                    return { ...block, text: swapField(block.text, nameA, nameB) };
                }
                return block;
            }
            if (kind === 'location') {
                if (['sceneHeading', 'section', 'title', 'action', 'note'].includes(block.type)) {
                    return { ...block, text: swapField(block.text, nameA, nameB) };
                }
            }
            return block;
        }),
    };
}

export function swapInProScript(script, kind, nameA, nameB) {
    if (!script || !script.scenes) return script;
    return {
        ...script,
        scenes: script.scenes.map((scene) => ({
            ...scene,
            label: kind === 'location' ? swapField(scene.label, nameA, nameB) : scene.label,
            shots: (scene.shots || []).map((shot) => {
                const next = { ...shot };
                if (kind === 'location' && shot.sceneHeading != null) next.sceneHeading = swapField(shot.sceneHeading, nameA, nameB);
                if (shot.action) next.action = swapField(shot.action, nameA, nameB);
                if (shot.actions) {
                    next.actions = shot.actions.map((row) => (row && row.text
                        ? { ...row, text: swapField(row.text, nameA, nameB) }
                        : row));
                }
                if (shot.elements) {
                    next.elements = shot.elements.map((el) => {
                        if (!el) return el;
                        if (el.type === 'dialogue') {
                            const characterName = kind === 'character'
                                ? swapCueName(el.characterName || el.character || '', nameA, nameB)
                                : (el.characterName || el.character || '');
                            return {
                                ...el,
                                characterName,
                                character: characterName,
                                dialogue: swapField(el.dialogue, nameA, nameB),
                                parenthetical: swapField(el.parenthetical, nameA, nameB),
                            };
                        }
                        if (el.type === 'action' || el.type === 'transition') {
                            return { ...el, text: swapField(el.text, nameA, nameB) };
                        }
                        return el;
                    });
                }
                if (shot.dialogueBlocks) {
                    next.dialogueBlocks = shot.dialogueBlocks.map((db) => {
                        const character = kind === 'character'
                            ? swapCueName(db.character || db.characterName || '', nameA, nameB)
                            : (db.character || db.characterName || '');
                        return {
                            ...db,
                            character,
                            characterName: character,
                            dialogue: swapField(db.dialogue, nameA, nameB),
                            parenthetical: swapField(db.parenthetical, nameA, nameB),
                        };
                    });
                }
                return next;
            }),
        })),
    };
}

export function swapInShotsProject(project, kind, nameA, nameB) {
    if (!project || !project.scenes) return project;
    return {
        ...project,
        scenes: project.scenes.map((scene) => ({
            ...scene,
            name: kind === 'location' ? swapField(scene.name, nameA, nameB) : scene.name,
            shots: (scene.shots || []).map((shot) => ({
                ...shot,
                subject: swapField(shot.subject, nameA, nameB),
                customPromptOverride: swapField(shot.customPromptOverride, nameA, nameB),
                dialogues: (shot.dialogues || []).map((d) => ({
                    ...d,
                    character: kind === 'character' ? swapCueName(d.character || '', nameA, nameB) : (d.character || ''),
                    text: swapField(d.text, nameA, nameB),
                })),
            })),
        })),
    };
}

export function countNameHits(text, name) {
    const n = String(name || '').trim();
    if (!text || !n) return 0;
    const re = new RegExp(`\\b${escapeRegExp(n)}\\b`, 'gi');
    return (String(text).match(re) || []).length;
}
