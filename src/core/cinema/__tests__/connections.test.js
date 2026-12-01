import {
    CONNECTIONS_KEY,
    clearProviderConfig,
    connectionFor,
    loadConnections,
    resetConnectionsCache,
    saveCustomProviders,
    saveProviderConfig,
    subscribeConnections
} from '../connections';
import { ApiError, describeApiError, rawRequest, requestJson } from '../../net';

describe('connections', () => {
    beforeEach(() => {
        localStorage.clear();
        resetConnectionsCache();
    });

    test('keeps keys per provider and drops empty fields', () => {
        saveProviderConfig('seedance', { apiKey: 'abc', baseUrl: '' });
        saveProviderConfig('veo', { apiKey: 'tok', project: 'film' });
        saveProviderConfig('veo', { project: '' });
        expect(loadConnections().config).toEqual({ seedance: { apiKey: 'abc' }, veo: { apiKey: 'tok' } });
        expect(JSON.parse(localStorage.getItem(CONNECTIONS_KEY)).config.seedance.apiKey).toBe('abc');
    });

    test('clears one provider and stores custom APIs', () => {
        saveProviderConfig('kling', { apiKey: 'k' });
        saveCustomProviders([{ id: 'custom_1', name: 'Mine' }]);
        clearProviderConfig('kling');
        expect(loadConnections().config.kling).toBeUndefined();
        expect(loadConnections().custom).toEqual([{ id: 'custom_1', name: 'Mine' }]);
    });

    test('survives broken storage', () => {
        localStorage.setItem(CONNECTIONS_KEY, '{nope');
        resetConnectionsCache();
        expect(loadConnections()).toEqual({ config: {}, custom: [] });
    });

    test('falls back to the Video Preview key', () => {
        expect(connectionFor('kling', { keys: { kling: ' old-key ' } })).toEqual({ apiKey: 'old-key' });
        expect(connectionFor('runway', { provider: 'runway', apiKey: 'r' })).toEqual({ apiKey: 'r' });
        saveProviderConfig('kling', { apiKey: 'new', baseUrl: 'http://x' });
        expect(connectionFor('kling', { keys: { kling: 'old-key' } })).toEqual({ apiKey: 'new', baseUrl: 'http://x' });
    });

    test('tells listeners about changes', () => {
        const seen = jest.fn();
        const stop = subscribeConnections(seen);
        saveProviderConfig('gemini', { apiKey: 'g' });
        stop();
        saveProviderConfig('gemini', { apiKey: 'h' });
        expect(seen).toHaveBeenCalledTimes(1);
    });
});

describe('net', () => {
    afterEach(() => {
        delete window.electronAPI;
        delete global.fetch;
    });

    test('picks the most helpful error text', () => {
        expect(describeApiError(400, { error: { message: 'Bad prompt' } }, '')).toBe('Bad prompt');
        expect(describeApiError(401, { msg: 'Invalid key' }, '')).toBe('Invalid key');
        expect(describeApiError(500, null, 'Server blew up')).toBe('Server blew up');
        expect(describeApiError(502, null, '<html>Bad gateway</html>')).toBe('HTTP 502');
    });

    test('goes through the desktop bridge when it exists', async () => {
        const request = jest.fn().mockResolvedValue({ status: 200, ok: true, text: '{"id":"1"}' });
        window.electronAPI = { cinema: { request } };
        const out = await requestJson({ url: 'http://x/api', method: 'POST', body: { a: 1 } });
        expect(out.json).toEqual({ id: '1' });
        expect(request).toHaveBeenCalledWith(expect.objectContaining({ url: 'http://x/api', body: '{"a":1}' }));
    });

    test('uses fetch in a plain browser and throws ApiError on failures', async () => {
        global.fetch = jest.fn().mockResolvedValue({ status: 429, ok: false, text: async () => '{"message":"Slow down"}', headers: { get: () => 'application/json' } });
        await expect(requestJson({ url: 'http://x/api' })).rejects.toMatchObject({ name: 'ApiError', status: 429, message: 'Slow down' });
        const raw = await rawRequest({ url: 'http://x/api', method: 'POST', body: { z: 1 }, headers: { Authorization: 'Bearer t' } });
        expect(raw.status).toBe(429);
        const [, init] = global.fetch.mock.calls[1];
        expect(init.headers).toEqual({ 'Content-Type': 'application/json', Authorization: 'Bearer t' });
        expect(new ApiError('m', 1, null).status).toBe(1);
    });
});
