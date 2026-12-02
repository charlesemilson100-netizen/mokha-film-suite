import { cameraFromSelections } from './camera';

// The shots of a project as the studio sees them: the plain subject plus the
// camera choices and dialogue made in the editor, and the editor's full prompt.
export function studioShots(project, compile) {
    if (!project) return [];
    const out = [];
    (project.scenes || []).forEach((scene) => {
        (scene.shots || []).forEach((shot, index) => {
            let editorPrompt = '';
            try { editorPrompt = shot.customPromptOverride || (compile ? compile(shot) : shot.subject) || ''; } catch (_e) { editorPrompt = shot.subject || ''; }
            out.push({
                key: `${scene.id}-${shot.uid || index}`,
                scene: scene.name || 'Scene',
                number: index + 1,
                subject: String(shot.subject || '').trim(),
                override: String(shot.customPromptOverride || '').trim(),
                editorPrompt: String(editorPrompt || '').trim(),
                camera: cameraFromSelections(shot.selections || {}),
                dialogues: (shot.dialogues || []).filter((d) => d && d.text).map((d) => ({ character: d.character || '', text: d.text, mood: d.mood || '' }))
            });
        });
    });
    return out;
}

export const shotLabel = (shot) => `${shot.scene} · Shot ${shot.number}`;

// What loading a shot into the studio changes.
export function settingsFromShot(shot, current, { autoTag, elements }) {
    const text = shot.override || shot.subject || shot.editorPrompt;
    const hasCamera = Object.values(shot.camera).some(Boolean);
    return {
        prompt: autoTag ? autoTag(text, elements) : text,
        shotKey: shot.key,
        dialogues: shot.dialogues,
        camera: hasCamera ? { ...current.camera, ...Object.fromEntries(Object.entries(shot.camera).filter(([, v]) => v)) } : current.camera
    };
}
