// Main shot/prompt editor projects (`projects` collection).
// Shape: { id, name, scenes: [{ id, name, shots: [{ uid, subject, selections, dialogues: [{ uid, character, text }], customPromptOverride, referenceImages }] }] }

const KIND = 'shots';

const same = (a, b) => String(a) === String(b);

const META_KEYS = ['shotType', 'angle', 'lens', 'movement', 'lighting', 'duration', 'aspectRatio'];

function shotKey(shot, index) {
    return shot && shot.uid ? shot.uid : `#${index}`;
}

function findShot(scene, shotId) {
    const shots = scene?.shots || [];
    if (typeof shotId === 'string' && shotId.startsWith('#')) return shots[Number(shotId.slice(1))] || null;
    return shots.find(s => s && same(s.uid, shotId)) || null;
}

function findDialogue(shot, elementId) {
    const list = shot?.dialogues || [];
    if (typeof elementId === 'string' && elementId.startsWith('#')) return list[Number(elementId.slice(1))] || null;
    return list.find(d => d && same(d.uid, elementId)) || null;
}

export function shotMetaText(shot, number) {
    const sel = shot?.selections || {};
    const parts = META_KEYS.map(k => sel[k]).filter(v => v && String(v).trim()).map(v => String(v).trim());
    if (sel.duration && !String(sel.duration).match(/[a-z]/i)) {
        const i = parts.indexOf(String(sel.duration).trim());
        if (i >= 0) parts[i] = `${parts[i]}s`;
    }
    return [`SHOT ${number}`, ...parts].join(' · ');
}

function ref(project, scene, shot, shotIndex, list, elementId, field) {
    return {
        kind: KIND,
        projectId: project.id,
        sceneId: scene.id,
        shotId: shot ? shotKey(shot, shotIndex) : null,
        list: list || null,
        elementId: elementId == null ? null : elementId,
        field,
    };
}

export const shotsAdapter = {
    kind: KIND,
    collection: 'projects',
    label: 'Shot Editor',

    listProjects(store) {
        return store.getAll('projects').map(p => ({ id: p.id, title: p.name || 'Untitled Project', updatedAt: p.updatedAt || null }));
    },

    title(project) {
        return project?.name || 'Untitled Project';
    },

    author() {
        return '';
    },

    /** ctx.compileShotPrompt(shot) → string; falls back to the subject when absent (e.g. tests). */
    toBlocks(project, ctx = {}) {
        const out = [];
        let number = 0;
        (project?.scenes || []).forEach(scene => {
            out.push({ type: 'sceneHeading', text: scene.name || '', sourceRef: ref(project, scene, null, 0, null, null, 'name') });
            (scene.shots || []).forEach((shot, i) => {
                number++;
                out.push({ type: 'shotMeta', text: shotMetaText(shot, number), sourceRef: ref(project, scene, shot, i, null, null, 'meta'), readOnly: true });
                out.push({ type: 'action', text: shot.subject || '', sourceRef: ref(project, scene, shot, i, null, null, 'subject') });
                (shot.dialogues || []).forEach((d, di) => {
                    const id = d && d.uid ? d.uid : `#${di}`;
                    out.push({ type: 'character', text: d?.character || '', sourceRef: ref(project, scene, shot, i, 'dialogues', id, 'character') });
                    out.push({ type: 'dialogue', text: d?.text || '', sourceRef: ref(project, scene, shot, i, 'dialogues', id, 'text') });
                });
                out.push({ type: 'shotPrompt', text: this.readText(project, ref(project, scene, shot, i, null, null, 'prompt'), ctx) || '', sourceRef: ref(project, scene, shot, i, null, null, 'prompt') });
            });
        });
        return out;
    },

    readText(project, r, ctx = {}) {
        const scene = (project?.scenes || []).find(s => same(s.id, r.sceneId));
        if (!scene) return undefined;
        if (r.shotId == null) return scene[r.field];
        const shot = findShot(scene, r.shotId);
        if (!shot) return undefined;
        if (r.list === 'dialogues') {
            const d = findDialogue(shot, r.elementId);
            return d ? d[r.field] ?? '' : undefined;
        }
        if (r.field === 'meta') {
            let n = 0;
            for (const sc of project.scenes) {
                for (const s of sc.shots || []) {
                    n++;
                    if (s === shot) return shotMetaText(shot, n);
                }
            }
            return shotMetaText(shot, n);
        }
        if (r.field === 'prompt') {
            if (shot.customPromptOverride) return shot.customPromptOverride;
            if (typeof ctx.compileShotPrompt === 'function') {
                try { return ctx.compileShotPrompt(shot) || ''; } catch (e) { return shot.subject || ''; }
            }
            return shot.subject || '';
        }
        return shot[r.field];
    },

    isReadOnly(r) {
        return r.field === 'meta';
    },

    referenceImages(project, r) {
        const scene = (project?.scenes || []).find(s => same(s.id, r.sceneId));
        const shot = scene && r.shotId != null ? findShot(scene, r.shotId) : null;
        return (shot?.referenceImages || []).map(img => (typeof img === 'string' ? img : img?.data || img?.url || img?.src)).filter(Boolean);
    },

    writeText(project, r, text) {
        if (this.isReadOnly(r)) return null;
        let found = false;
        const scenes = (project?.scenes || []).map(scene => {
            if (!same(scene.id, r.sceneId)) return scene;
            if (r.shotId == null) { found = true; return { ...scene, [r.field]: text }; }
            const target = findShot(scene, r.shotId);
            if (!target) return scene;
            return {
                ...scene,
                shots: scene.shots.map(shot => {
                    if (shot !== target) return shot;
                    if (r.list === 'dialogues') {
                        const d = findDialogue(shot, r.elementId);
                        if (!d) return shot;
                        found = true;
                        return { ...shot, dialogues: shot.dialogues.map(x => (x === d ? { ...x, [r.field]: text } : x)) };
                    }
                    found = true;
                    if (r.field === 'prompt') return { ...shot, customPromptOverride: text };
                    return { ...shot, [r.field]: text };
                }),
            };
        });
        return found ? { ...project, scenes } : null;
    },
};
