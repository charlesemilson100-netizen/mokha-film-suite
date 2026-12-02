let counter = 0;

export function uid(prefix = 'id') {
    counter = (counter + 1) % 1679616;
    return `${prefix}_${Date.now().toString(36)}${counter.toString(36).padStart(4, '0')}${Math.random().toString(36).slice(2, 6)}`;
}

function ensureListIds(list, prefix, seen) {
    if (!Array.isArray(list)) return { list, changed: false };
    let changed = false;
    const next = list.map(item => {
        if (!item || typeof item !== 'object') return item;
        if (item.uid && !seen.has(item.uid)) {
            seen.add(item.uid);
            return item;
        }
        changed = true;
        const fresh = uid(prefix);
        seen.add(fresh);
        return { ...item, uid: fresh };
    });
    return { list: changed ? next : list, changed };
}

/**
 * Shots and dialogues in the main editor are addressed by array index, which
 * breaks as soon as they are reordered. Export Studio links them by `uid`, so
 * every shot/dialogue gets one, and copies made by duplicate get a fresh one.
 * Returns the same array instance when nothing needed fixing.
 */
export function ensureShotIds(projects) {
    if (!Array.isArray(projects)) return projects;
    let anyChanged = false;
    const next = projects.map(project => {
        if (!project || !Array.isArray(project.scenes)) return project;
        const seenShots = new Set();
        const seenDialogues = new Set();
        let projectChanged = false;
        const scenes = project.scenes.map(scene => {
            if (!scene || !Array.isArray(scene.shots)) return scene;
            const shotsResult = ensureListIds(scene.shots, 'shot', seenShots);
            let sceneChanged = shotsResult.changed;
            const shots = shotsResult.list.map(shot => {
                if (!shot || !Array.isArray(shot.dialogues)) return shot;
                const d = ensureListIds(shot.dialogues, 'dlg', seenDialogues);
                if (!d.changed) return shot;
                sceneChanged = true;
                return { ...shot, dialogues: d.list };
            });
            if (!sceneChanged) return scene;
            projectChanged = true;
            return { ...scene, shots };
        });
        if (!projectChanged) return project;
        anyChanged = true;
        return { ...project, scenes };
    });
    return anyChanged ? next : projects;
}
