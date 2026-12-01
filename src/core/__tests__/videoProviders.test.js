import { VideoBridge } from '../../engine/llm';
import {
    fromBlockingGenerator,
    getVideoProvider,
    JOB_STATUS,
    listVideoProviders,
    registerVideoProvider,
    resolveApiKey,
    unregisterVideoProvider,
    waitForJob
} from '../videoProviders';
import '../cinema/providers';

const flush = () => new Promise(resolve => setTimeout(resolve, 0));
const noSleep = () => flush();

afterEach(() => {
    jest.restoreAllMocks();
    unregisterVideoProvider('fake');
});

test('Runway, Kling and Pika are registered behind the provider interface', () => {
    const ids = listVideoProviders().map(p => p.id);
    expect(ids).toEqual(expect.arrayContaining(['runway', 'kling', 'pika']));
    for (const p of listVideoProviders()) {
        expect(typeof p.generate).toBe('function');
        expect(typeof p.poll).toBe('function');
        expect(p.capabilities.durations.length).toBeGreaterThan(0);
        expect(p.capabilities.ratios.length).toBeGreaterThan(0);
    }
});

test('registerVideoProvider validates the interface and fills defaults', () => {
    expect(() => registerVideoProvider({ id: 'fake', label: 'Fake' })).toThrow(/generate\(\) and poll\(\)/);
    expect(() => registerVideoProvider({ label: 'No id', generate() {}, poll() {} })).toThrow(/id and a label/);
    const p = registerVideoProvider({ id: 'fake', label: 'Fake', generate: async () => ({}), poll: async () => ({}) });
    expect(p.capabilities).toMatchObject({ textToVideo: true, imageToVideo: false });
    expect(p.isConfigured()).toBe(true);
    expect(getVideoProvider('fake')).toBe(p);
});

test('fromBlockingGenerator turns submit-and-wait into generate/poll jobs', async () => {
    let finish;
    const provider = fromBlockingGenerator({ id: 'fake', label: 'Fake', run: () => new Promise(resolve => { finish = resolve; }) });
    const { jobId, status } = await provider.generate('a prompt', [], {});
    expect(status).toBe(JOB_STATUS.RUNNING);
    expect((await provider.poll(jobId)).status).toBe(JOB_STATUS.RUNNING);
    finish({ url: 'https://cdn/video.mp4', taskId: 'task-1' });
    await flush();
    expect(await provider.poll(jobId)).toMatchObject({ jobId, status: JOB_STATUS.SUCCEEDED, url: 'https://cdn/video.mp4', providerJobId: 'task-1' });
    expect((await provider.poll('missing')).status).toBe(JOB_STATUS.FAILED);
});

test('failures surface through poll and waitForJob', async () => {
    const provider = fromBlockingGenerator({ id: 'fake', label: 'Fake', run: async () => { throw new Error('quota exceeded'); } });
    const { jobId } = await provider.generate('x');
    const updates = [];
    const final = await waitForJob(provider, jobId, { sleep: noSleep, onUpdate: s => updates.push(s.status) });
    expect(final).toMatchObject({ status: JOB_STATUS.FAILED, error: 'quota exceeded' });
    expect(updates[updates.length - 1]).toBe(JOB_STATUS.FAILED);
});

test('waitForJob gives up after the timeout', async () => {
    const provider = { poll: async (jobId) => ({ jobId, status: JOB_STATUS.RUNNING }) };
    const final = await waitForJob(provider, 'j1', { timeout: 0, sleep: noSleep });
    expect(final).toMatchObject({ status: JOB_STATUS.FAILED, error: expect.stringMatching(/Timed out/) });
});

test('resolveApiKey reads per-provider keys or the active provider key', () => {
    expect(resolveApiKey('kling', { provider: 'kling', apiKey: ' k1 ' })).toBe('k1');
    expect(resolveApiKey('runway', { provider: 'kling', apiKey: 'k1' })).toBe('');
    expect(resolveApiKey('runway', { keys: { runway: 'r1' } })).toBe('r1');
});

test('the Runway adapter calls VideoBridge with mapped options and the saved key', async () => {
    const spy = jest.spyOn(VideoBridge, 'generateRunway').mockResolvedValue({ url: 'https://runway/out.mp4', taskId: 't9' });
    const runway = getVideoProvider('runway');
    expect(runway.isConfigured({ provider: 'runway', apiKey: 'rk' })).toBe(true);
    const { jobId } = await runway.generate('neon alley', [], { duration: 10, ratio: '9:16', settings: { provider: 'runway', apiKey: 'rk' } });
    const final = await waitForJob(runway, jobId, { sleep: noSleep });
    expect(spy).toHaveBeenCalledWith('neon alley', 'rk', expect.objectContaining({ duration: 10, ratio: '720:1280' }));
    expect(final).toMatchObject({ status: JOB_STATUS.SUCCEEDED, url: 'https://runway/out.mp4' });
});

test('a provider without a key fails with a helpful message', async () => {
    const pika = getVideoProvider('pika');
    expect(pika.isConfigured({})).toBe(false);
    const { jobId } = await pika.generate('x', [], { settings: {} });
    const final = await waitForJob(pika, jobId, { sleep: noSleep });
    expect(final.error).toMatch(/No Pika API key/);
});
