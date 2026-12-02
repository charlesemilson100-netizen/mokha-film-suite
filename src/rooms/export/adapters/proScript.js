// Pro Script Builder story projects (`storyProjects` collection).
// Shape: { id, title, author, script: { scenes: [{ id, label, shots: [{ id, sceneHeading, elements, action?, actions?, dialogueBlocks? }] }] } }

const KIND = 'pro';

const same = (a, b) => String(a) === String(b);

function scenesOf(project) {
    return project?.script?.scenes || [];
}

function ref(project, scene, shot, list, elementId, field) {
    return {
        kind: KIND,
        projectId: project.id,
        sceneId: scene.id,
        shotId: shot ? shot.id : null,
        list: list || null,
        elementId: elementId == null ? null : elementId,
        field,
    };
}

const itemKey = (item, index) => (item && item.id != null ? item.id : `#${index}`);

function findItem(list, elementId) {
    if (!Array.isArray(list)) return null;
    if (typeof elementId === 'string' && elementId.startsWith('#')) return list[Number(elementId.slice(1))] || null;
    return list.find(item => item && same(item.id, elementId)) || null;
}

const DIALOGUE_CHARACTER_FIELDS = ['characterName', 'character'];

function readField(obj, field) {
    if (!obj) return undefined;
    if (field === 'characterName') return obj.characterName ?? obj.character;
    return obj[field];
}

export const proScriptAdapter = {
    kind: KIND,
    collection: 'storyProjects',
    label: 'Pro Script',

    listProjects(store) {
        return store.getAll('storyProjects').map(p => ({
            id: p.id,
            title: p.title || p.script?.title || 'Untitled Script',
            updatedAt: p.metadata?.updatedAt || p.updatedAt || p.savedAt || null,
        }));
    },

    title(project) {
        return project?.title || project?.script?.title || 'Untitled Script';
    },

    author(project) {
        return project?.author || project?.script?.author || '';
    },

    toBlocks(project) {
        const out = [];
        const push = (type, text, sourceRef, extra) => out.push({ type, text: text == null ? '' : String(text), sourceRef, ...extra });
        scenesOf(project).forEach(scene => {
            push('section', scene.label || '', ref(project, scene, null, null, null, 'label'));
            (scene.shots || []).forEach(shot => {
                if (shot.sceneHeading != null) push('sceneHeading', shot.sceneHeading, ref(project, scene, shot, null, null, 'sceneHeading'));
                (shot.elements || []).forEach((el, i) => {
                    const id = itemKey(el, i);
                    if (el.type === 'dialogue') {
                        push('character', readField(el, 'characterName') || '', ref(project, scene, shot, 'elements', id, 'characterName'));
                        push('parenthetical', el.parenthetical || '', ref(project, scene, shot, 'elements', id, 'parenthetical'));
                        push('dialogue', el.dialogue || '', ref(project, scene, shot, 'elements', id, 'dialogue'));
                    } else {
                        const type = ['action', 'transition', 'character', 'parenthetical'].includes(el.type) ? el.type : el.type === 'heading' ? 'sceneHeading' : 'action';
                        push(type, el.text || '', ref(project, scene, shot, 'elements', id, 'text'));
                    }
                });
                if (typeof shot.action === 'string' && shot.action) push('action', shot.action, ref(project, scene, shot, null, null, 'action'));
                (shot.actions || []).forEach((a, i) => push('action', a?.text || '', ref(project, scene, shot, 'actions', itemKey(a, i), 'text')));
                (shot.dialogueBlocks || []).forEach((db, i) => {
                    const id = itemKey(db, i);
                    push('character', readField(db, 'characterName') || '', ref(project, scene, shot, 'dialogueBlocks', id, 'characterName'));
                    push('parenthetical', db?.parenthetical || '', ref(project, scene, shot, 'dialogueBlocks', id, 'parenthetical'));
                    push('dialogue', db?.dialogue || '', ref(project, scene, shot, 'dialogueBlocks', id, 'dialogue'));
                });
            });
        });
        return out;
    },

    readText(project, r) {
        const scene = scenesOf(project).find(s => same(s.id, r.sceneId));
        if (!scene) return undefined;
        if (r.shotId == null) return readField(scene, r.field);
        const shot = (scene.shots || []).find(s => same(s.id, r.shotId));
        if (!shot) return undefined;
        if (!r.list) return readField(shot, r.field);
        const item = findItem(shot[r.list], r.elementId);
        return item ? readField(item, r.field) ?? '' : undefined;
    },

    /** Returns an updated project, or null when the reference no longer resolves. */
    writeText(project, r, text) {
        let found = false;
        const setField = (obj) => {
            found = true;
            if (DIALOGUE_CHARACTER_FIELDS.includes(r.field)) {
                const key = 'characterName' in obj || !('character' in obj) ? 'characterName' : 'character';
                return { ...obj, [key]: text };
            }
            return { ...obj, [r.field]: text };
        };
        const scenes = scenesOf(project).map(scene => {
            if (!same(scene.id, r.sceneId)) return scene;
            if (r.shotId == null) return setField(scene);
            return {
                ...scene,
                shots: (scene.shots || []).map(shot => {
                    if (!same(shot.id, r.shotId)) return shot;
                    if (!r.list) return setField(shot);
                    const list = shot[r.list] || [];
                    const target = findItem(list, r.elementId);
                    if (!target) return shot;
                    return { ...shot, [r.list]: list.map(item => (item === target ? setField(item) : item)) };
                }),
            };
        });
        if (!found) return null;
        const updatedAt = new Date().toISOString();
        return {
            ...project,
            script: { ...project.script, scenes },
            metadata: { ...(project.metadata || {}), updatedAt },
        };
    },
};
