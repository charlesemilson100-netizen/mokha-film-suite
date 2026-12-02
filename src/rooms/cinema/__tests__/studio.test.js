import { JOB_STATUS, registerVideoProvider, unregisterVideoProvider } from '../../../core/videoProviders';
import { createPersistedStore } from '../studio/persisted';
import { activeMention, autoTag, filterElements, findMentions, insertMention, slugHandle, uniqueHandle } from '../studio/mentions';
import { makeElement, normalizeElements, syncFromLibraries } from '../studio/elements';
import { cameraFromSelections, cameraPhrase, emptyCamera } from '../studio/camera';
import { compileStudioPrompt } from '../studio/compile';
import { applyPreset, defaultSettings, normalizeSettings, snapshotPreset } from '../studio/settings';
import { settingsFromShot, studioShots } from '../studio/shots';
import { SEEDANCE_MODELS } from '../../../core/cinema/providers/seedance';
import { VEO_MODELS } from '../../../core/cinema/providers/veo';
import { getRenders, resetRendersForTests } from '../renderHistory';
import { startRender, resumePendingRenders, cancelRender } from '../studio/runner';

const memory = () => {
    const data = {};
    return { getItem: (k) => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = String(v); } };
};

const file = (kind, assetId = `${kind}1.png`) => ({ assetId, mime: kind === 'image' ? 'image/png' : `${kind}/mp4`, name: assetId, kind });

const cast = () => {
    let list = [];
    const add = (input) => { const el = makeElement(list, input); list = [...list, el]; return el; };
    return { add, list: () => list };
};

describe('mentions', () => {
    test('handles are tidy and unique', () => {
        expect(slugHandle('Mara Voss')).toBe('MaraVoss');
        expect(slugHandle('Zoë & Co.')).toBe('ZoeCo');
        expect(uniqueHandle('Mara', ['mara', 'Mara2'])).toBe('Mara3');
    });

    test('finds handles, first names and unknown tags', () => {
        const c = cast();
        c.add({ type: 'character', name: 'Mara Voss' });
        c.add({ type: 'location', name: 'Neon Alley' });
        const found = findMentions('@MaraVoss meets @Mara in @NeonAlley, not @Ghost or mail@home.com', c.list());
        expect(found.map((m) => m.token)).toEqual(['@MaraVoss', '@Mara', '@NeonAlley', '@Ghost']);
        expect(found[1].element.name).toBe('Mara Voss');
        expect(found[3].element).toBeNull();
    });

    test('a first name shared by two elements is not guessed', () => {
        const c = cast();
        c.add({ type: 'character', name: 'Mara Voss' });
        c.add({ type: 'character', name: 'Mara Lin' });
        expect(findMentions('@Mara', c.list())[0].element).toBeNull();
    });

    test('active mention under the caret and insertion', () => {
        const text = 'Shot of @Ma';
        const mention = activeMention(text, text.length);
        expect(mention).toEqual({ start: 8, end: 11, query: 'Ma' });
        expect(activeMention('no tag here', 4)).toBeNull();
        expect(activeMention('mail@ho', 7)).toBeNull();
        const out = insertMention(text, mention, 'MaraVoss');
        expect(out.text).toBe('Shot of @MaraVoss ');
        expect(out.caret).toBe(out.text.length);
        const mid = insertMention('see @Ma run', activeMention('see @Ma run', 7), 'MaraVoss');
        expect(mid.text).toBe('see @MaraVoss run');
    });

    test('filtering ranks prefix matches first', () => {
        const c = cast();
        c.add({ type: 'character', name: 'Anna Marie' });
        c.add({ type: 'character', name: 'Marcus' });
        c.add({ type: 'location', name: 'Dark Marsh' });
        expect(filterElements(c.list(), 'mar').map((e) => e.name)).toEqual(['Marcus', 'Anna Marie', 'Dark Marsh']);
        expect(filterElements(c.list(), '')).toHaveLength(3);
    });

    test('auto tag turns names into mentions once', () => {
        const c = cast();
        c.add({ type: 'character', name: 'Mara' });
        c.add({ type: 'location', name: 'Neon Alley' });
        expect(autoTag('Mara walks through Neon Alley. mara smiles. @Mara waves', c.list()))
            .toBe('@Mara walks through @NeonAlley. @Mara smiles. @Mara waves');
    });
});

describe('elements', () => {
    test('library items become elements, keep user files and drop empty orphans', () => {
        const first = syncFromLibraries([], {
            characters: [{ id: 'c1', name: 'Mara', role: 'Hero', appearance: 'red coat' }],
            locations: [{ id: 'l1', name: 'Alley', description: 'rainy' }],
            voices: [{ id: 'v1', name: 'Gruff', description: 'deep', accent: 'British' }]
        });
        expect(first.map((e) => e.type)).toEqual(['character', 'location', 'voice']);
        expect(first[0].description).toBe('Hero. red coat');
        expect(first[2].description).toMatch(/British accent/);

        const withFile = first.map((e) => (e.type === 'character' ? { ...e, files: [file('image')] } : e));
        const second = syncFromLibraries(withFile, { characters: [{ id: 'c1', name: 'Mara V', role: 'Hero', appearance: 'blue coat' }] });
        expect(second.find((e) => e.type === 'character')).toMatchObject({ name: 'Mara V', description: 'Hero. blue coat' });
        expect(second.find((e) => e.type === 'character').files).toHaveLength(1);
        expect(second.some((e) => e.type === 'location')).toBe(false);
        expect(syncFromLibraries(second, { characters: [{ id: 'c1', name: 'Mara V', role: 'Hero', appearance: 'blue coat' }] })).toBe(second);
    });

    test('normalize repairs handles and drops junk', () => {
        const out = normalizeElements([{ id: 'a', name: 'Mara', handle: 'Mara' }, { id: 'b', name: 'Mara', handle: 'Mara' }, { nope: true }]);
        expect(out.map((e) => e.handle)).toEqual(['Mara', 'Mara2']);
    });
});

describe('camera', () => {
    test('phrase reads like a director note', () => {
        const phrase = cameraPhrase({ ...emptyCamera(), body: 'ARRI Alexa 65', lensType: 'Anamorphic', lens: '35mm Standard', aperture: 'f/2.0', shotSize: 'Close-Up (CU)', movement: 'Dolly In', film: 'Kodak Portra 400' });
        expect(phrase).toMatch(/^Shot on ARRI Alexa 65 with a anamorphic 35mm Standard lens at f\/2.0/);
        expect(phrase).toMatch(/Close-Up/);
        expect(phrase).toMatch(/Camera: Dolly In/);
        expect(phrase).toMatch(/Film look: Kodak Portra 400/);
        expect(cameraPhrase(emptyCamera())).toBe('');
    });

    test('editor selections map onto studio camera fields', () => {
        const camera = cameraFromSelections({ shotType: 'Wide Shot (WS)', movement: 'Orbit', camera: 'RED V-Raptor', actionSpeed: 'Slow Motion' });
        expect(camera).toMatchObject({ shotSize: 'Wide Shot (WS)', movement: 'Orbit', body: 'RED V-Raptor', speed: 'Slow Motion' });
    });
});

describe('compile', () => {
    const setup = () => {
        const c = cast();
        const mara = c.add({ type: 'character', name: 'Mara', description: 'Hero in a red coat', files: [file('image', 'mara.png')] });
        const alley = c.add({ type: 'location', name: 'Neon Alley', description: 'Rainy cyberpunk street', files: [file('image', 'alley.png')] });
        const song = c.add({ type: 'audio', name: 'Theme', files: [file('audio', 'theme.mp3')] });
        return { elements: c.list(), mara, alley, song };
    };

    test('mentions become names, descriptions, camera and numbered references', () => {
        const { elements } = setup();
        const settings = { ...defaultSettings(), camera: { ...emptyCamera(), movement: 'Dolly In' }, ambience: 'rain', audio: true };
        const out = compileStudioPrompt({ text: '@Mara runs through @NeonAlley', elements, settings, model: SEEDANCE_MODELS[0], dialogues: [{ character: 'Mara', text: 'Run!', mood: 'Terrified' }] });
        expect(out.prompt.startsWith('Mara runs through Neon Alley')).toBe(true);
        expect(out.prompt).toMatch(/Mara: Hero in a red coat/);
        expect(out.prompt).toMatch(/Camera: Dolly In/);
        expect(out.prompt).toMatch(/Ambience: rain/);
        expect(out.prompt).toMatch(/Mara \(terrified\): "Run!"/);
        expect(out.prompt).toMatch(/Image 1 = Mara \(character\); Image 2 = Neon Alley \(location\)/);
        expect(out.references.map((r) => r.assetId)).toEqual(['mara.png', 'alley.png']);
    });

    test('Seedance keeps an audio file reference that has not been loaded yet', () => {
        const { elements } = setup();
        const out = compileStudioPrompt({ text: '@Mara with @Theme', elements, settings: defaultSettings(), model: SEEDANCE_MODELS[0] });
        expect(out.references.map((r) => r.kind)).toEqual(['image', 'audio']);
        expect(out.prompt).toMatch(/Audio 1 = Theme/);
    });

    test('unknown tags and empty elements are warned about', () => {
        const c = cast();
        c.add({ type: 'character', name: 'Bare' });
        const out = compileStudioPrompt({ text: '@Bare and @Nobody', elements: c.list(), settings: defaultSettings(), model: SEEDANCE_MODELS[0] });
        expect(out.warnings.join(' ')).toMatch(/@Nobody is not one of your elements/);
        expect(out.warnings.join(' ')).toMatch(/Bare has no description or files/);
        expect(compileStudioPrompt({ text: '  ', elements: [], settings: defaultSettings(), model: SEEDANCE_MODELS[0] }).warnings).toContain('Write a prompt first.');
    });

    test('references are trimmed to what the model takes and numbered afterwards', () => {
        const c = cast();
        c.add({ type: 'character', name: 'A', files: [file('image', 'a1.png'), file('image', 'a2.png'), file('image', 'a3.png'), file('image', 'a4.png')] });
        const out = compileStudioPrompt({ text: '@A', elements: c.list(), settings: defaultSettings(), model: VEO_MODELS[0] });
        expect(out.references).toHaveLength(3);
        expect(out.notes.join(' ')).toMatch(/Only 3 image references fit/);
        expect(out.prompt).toMatch(/Image 3 = A/);
        expect(out.prompt).not.toMatch(/Image 4/);
    });

    test('audio references are dropped for models without audio input', () => {
        const { elements } = setup();
        const out = compileStudioPrompt({ text: '@Theme under @Mara', elements, settings: defaultSettings(), model: VEO_MODELS[0] });
        expect(out.references.every((r) => r.kind !== 'audio')).toBe(true);
        expect(out.notes.join(' ')).toMatch(/does not take audio/);
    });

    test('dialogue is flagged when the model is silent', () => {
        const model = SEEDANCE_MODELS.find((m) => m.audio === 'none');
        const out = compileStudioPrompt({ text: 'Mara talks', elements: [], settings: { ...defaultSettings(), audio: true }, model, dialogues: [{ character: 'Mara', text: 'Hi' }] });
        expect(out.prompt).not.toMatch(/Dialogue/);
        expect(out.warnings.join(' ')).toMatch(/audio is off or unsupported/);
    });

    test('a public link on a video element is sent as a video reference', () => {
        const c = cast();
        c.add({ type: 'video', name: 'RunCycle', url: 'https://cdn.example/run.mp4' });
        const out = compileStudioPrompt({ text: 'Mara moves like @RunCycle', elements: c.list(), settings: defaultSettings(), model: SEEDANCE_MODELS[0] });
        expect(out.references[0]).toMatchObject({ kind: 'video', url: 'https://cdn.example/run.mp4' });
        expect(out.prompt).toMatch(/Video 1 = RunCycle/);
    });

    test('start frame is passed through to the request', () => {
        const frame = { assetId: 'f.png', mime: 'image/png', name: 'Frame' };
        const out = compileStudioPrompt({ text: 'go', elements: [], settings: { ...defaultSettings(), startFrame: frame }, model: VEO_MODELS[0] });
        expect(out.request.startFrame).toEqual(frame);
        expect(out.prompt).toMatch(/starts from the given first frame/);
    });
});

describe('settings and presets', () => {
    test('normalize fills gaps and clamps variations', () => {
        const s = normalizeSettings({ variations: 9, camera: { body: 'X' }, duration: '8' });
        expect(s.variations).toBe(4);
        expect(s.duration).toBe(8);
        expect(s.camera.lens).toBe('');
        expect(normalizeSettings(null)).toEqual(defaultSettings());
    });

    test('a preset captures the look but not the prompt or frames', () => {
        const current = { ...defaultSettings(), prompt: 'secret', ratio: '9:16', camera: { ...emptyCamera(), body: 'RED V-Raptor' }, startFrame: { assetId: 'x' } };
        const preset = snapshotPreset('Reel', current);
        expect(preset.settings.prompt).toBeUndefined();
        expect(preset.settings.startFrame).toBeUndefined();
        const applied = applyPreset({ ...defaultSettings(), prompt: 'keep me' }, preset);
        expect(applied).toMatchObject({ prompt: 'keep me', ratio: '9:16', camera: { body: 'RED V-Raptor' } });
    });

    test('a persisted store survives a reload and notifies listeners', () => {
        const storage = memory();
        const a = createPersistedStore('k', { fallback: () => ({ n: 1 }), storage });
        const seen = jest.fn();
        a.subscribe(seen);
        a.set({ n: 2 });
        expect(seen).toHaveBeenCalled();
        const b = createPersistedStore('k', { fallback: () => ({ n: 1 }), storage });
        expect(b.get()).toEqual({ n: 2 });
    });
});

describe('shots', () => {
    const project = { scenes: [{ id: 's1', name: 'Chase', shots: [{ uid: 'u1', subject: 'Mara runs', selections: { shotType: 'Wide Shot (WS)', movement: 'Tracking / Follow' }, dialogues: [{ character: 'Mara', text: 'Go!', mood: 'Angry' }] }, { uid: 'u2', subject: 'Empty' }] }] };

    test('shots carry camera choices and dialogue', () => {
        const shots = studioShots(project, (shot) => `FULL ${shot.subject}`);
        expect(shots).toHaveLength(2);
        expect(shots[0]).toMatchObject({ number: 1, subject: 'Mara runs', editorPrompt: 'FULL Mara runs', camera: { shotSize: 'Wide Shot (WS)', movement: 'Tracking / Follow' } });
        expect(shots[0].dialogues).toEqual([{ character: 'Mara', text: 'Go!', mood: 'Angry' }]);
    });

    test('loading a shot only overwrites camera fields the shot sets', () => {
        const shots = studioShots(project);
        const current = { ...defaultSettings(), camera: { ...emptyCamera(), lighting: 'Golden Hour', movement: 'Orbit' } };
        const c = cast();
        c.add({ type: 'character', name: 'Mara' });
        const patch = settingsFromShot(shots[0], current, { autoTag, elements: c.list() });
        expect(patch.prompt).toBe('@Mara runs');
        expect(patch.camera).toMatchObject({ lighting: 'Golden Hour', movement: 'Tracking / Follow', shotSize: 'Wide Shot (WS)' });
        expect(settingsFromShot(shots[1], current, { autoTag, elements: [] }).camera).toBe(current.camera);
    });
});

describe('runner', () => {
    beforeEach(() => resetRendersForTests());
    afterEach(() => unregisterVideoProvider('fake_studio'));

    const fakeProvider = (script) => {
        let polls = 0;
        const provider = {
            id: 'fake_studio',
            label: 'Fake',
            resumable: true,
            capabilities: { durations: [5], ratios: ['16:9'] },
            isConfigured: () => true,
            generate: jest.fn(async () => ({ jobId: 'fake~1', status: JOB_STATUS.RUNNING, notes: ['a note'] })),
            poll: jest.fn(async (jobId) => script[Math.min(polls++, script.length - 1)](jobId))
        };
        registerVideoProvider(provider);
        return provider;
    };

    const waitFor = async (predicate) => {
        for (let i = 0; i < 200; i += 1) {
            if (predicate()) return;
            await new Promise((r) => setTimeout(r, 5));
        }
        throw new Error('timed out');
    };

    test('a render goes queued, running, succeeded and records what was used', async () => {
        const provider = fakeProvider([(jobId) => ({ jobId, status: JOB_STATUS.SUCCEEDED, url: 'https://cdn/v.mp4' })]);
        const settings = { ...defaultSettings(), prompt: '@Mara runs' };
        const compiled = compileStudioPrompt({ text: settings.prompt, elements: [], settings, model: SEEDANCE_MODELS[0] });
        const id = startRender({ provider, model: { id: 'm1', label: 'Model 1' }, compiled, settings });
        expect(getRenders()[0]).toMatchObject({ id, status: JOB_STATUS.QUEUED, modelLabel: 'Model 1', resumable: true });
        await waitFor(() => getRenders()[0].status === JOB_STATUS.SUCCEEDED);
        const job = getRenders()[0];
        expect(job).toMatchObject({ jobId: 'fake~1', url: 'https://cdn/v.mp4', assetId: null });
        expect(job.notes).toContain('a note');
        expect(job.settingsSnapshot.prompt).toBe('@Mara runs');
        expect(provider.generate.mock.calls[0][0]).toBe(compiled.prompt);
    });

    test('a failed generate call ends the render with the error', async () => {
        const provider = fakeProvider([() => ({})]);
        provider.generate.mockRejectedValueOnce(new Error('No credit'));
        const settings = { ...defaultSettings(), prompt: 'x' };
        const compiled = compileStudioPrompt({ text: 'x', elements: [], settings, model: SEEDANCE_MODELS[0] });
        startRender({ provider, model: null, compiled, settings });
        await waitFor(() => getRenders()[0].status === JOB_STATUS.FAILED);
        expect(getRenders()[0].error).toBe('No credit');
    });

    test('unfinished resumable renders are picked up again', async () => {
        const provider = fakeProvider([(jobId) => ({ jobId, status: JOB_STATUS.SUCCEEDED, url: 'https://cdn/r.mp4' })]);
        localStorage.setItem('mokha_cinema_renders', JSON.stringify([{ id: 'old', providerId: 'fake_studio', status: JOB_STATUS.RUNNING, resumable: true, jobId: 'fake~9', createdAt: Date.now() }]));
        resumePendingRenders();
        await waitFor(() => getRenders()[0].status === JOB_STATUS.SUCCEEDED);
        expect(provider.poll).toHaveBeenCalledWith('fake~9');
        localStorage.removeItem('mokha_cinema_renders');
    });

    test('a render whose provider is gone is marked failed', () => {
        localStorage.setItem('mokha_cinema_renders', JSON.stringify([{ id: 'old', providerId: 'vanished', providerLabel: 'Vanished', status: JOB_STATUS.RUNNING, resumable: true, jobId: 'v~1', createdAt: Date.now() }]));
        resumePendingRenders();
        expect(getRenders()[0].status).toBe(JOB_STATUS.FAILED);
        expect(getRenders()[0].error).toMatch(/no longer set up/);
        localStorage.removeItem('mokha_cinema_renders');
    });

    test('cancel stops following', async () => {
        const provider = fakeProvider([(jobId) => ({ jobId, status: JOB_STATUS.RUNNING })]);
        const settings = { ...defaultSettings(), prompt: 'x' };
        const compiled = compileStudioPrompt({ text: 'x', elements: [], settings, model: SEEDANCE_MODELS[0] });
        const id = startRender({ provider, model: null, compiled, settings });
        await waitFor(() => provider.poll.mock.calls.length > 0);
        cancelRender(id);
        expect(getRenders()[0].status).toBe(JOB_STATUS.FAILED);
        expect(getRenders()[0].error).toMatch(/Stopped/);
    });
});
