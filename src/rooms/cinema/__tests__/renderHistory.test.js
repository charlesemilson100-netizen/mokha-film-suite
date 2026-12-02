import { JOB_STATUS } from '../../../core/videoProviders';
import {
  MAX_RENDER_HISTORY,
  RENDER_HISTORY_KEY,
  clipSource,
  getRenders,
  loadRenders,
  resetRendersForTests,
  saveRenders,
  subscribeRenders,
  updateRenders
} from '../renderHistory';

const memoryStorage = () => {
  const data = {};
  return {
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => { data[k] = String(v); },
    data
  };
};

beforeEach(() => resetRendersForTests());

test('a render still running when the app closed is marked failed on load', () => {
  const storage = memoryStorage();
  storage.setItem(RENDER_HISTORY_KEY, JSON.stringify([
    { id: 'a', status: JOB_STATUS.RUNNING, createdAt: 1 },
    { id: 'b', status: JOB_STATUS.SUCCEEDED, url: 'https://x/b.mp4', createdAt: 2 }
  ]));
  const [a, b] = loadRenders(storage, 999);
  expect(a.status).toBe(JOB_STATUS.FAILED);
  expect(a.error).toMatch(/Interrupted/);
  expect(a.finishedAt).toBe(999);
  expect(b.status).toBe(JOB_STATUS.SUCCEEDED);
});

test('a resumable render with a job id keeps running after a restart', () => {
  const storage = memoryStorage();
  storage.setItem(RENDER_HISTORY_KEY, JSON.stringify([
    { id: 'a', status: JOB_STATUS.RUNNING, resumable: true, jobId: 'seedance~abc', createdAt: 1 },
    { id: 'b', status: JOB_STATUS.RUNNING, resumable: true, createdAt: 2 }
  ]));
  const [a, b] = loadRenders(storage, 999);
  expect(a.status).toBe(JOB_STATUS.RUNNING);
  expect(b.status).toBe(JOB_STATUS.FAILED);
});

test('corrupt or missing history loads as an empty list', () => {
  const storage = memoryStorage();
  storage.setItem(RENDER_HISTORY_KEY, '{not json');
  expect(loadRenders(storage)).toEqual([]);
  expect(loadRenders(memoryStorage())).toEqual([]);
});

test('updates are persisted and notify subscribers', () => {
  const storage = memoryStorage();
  const seen = [];
  const unsubscribe = subscribeRenders((list) => seen.push(list.length));
  updateRenders(list => [{ id: 'j1', status: JOB_STATUS.QUEUED }, ...list], storage);
  updateRenders(list => list.map(j => ({ ...j, status: JOB_STATUS.SUCCEEDED, assetId: 'x.mp4' })), storage);
  unsubscribe();
  updateRenders(list => list, storage);
  expect(seen).toEqual([1, 1]);
  const saved = JSON.parse(storage.data[RENDER_HISTORY_KEY]);
  expect(saved[0]).toMatchObject({ id: 'j1', status: JOB_STATUS.SUCCEEDED, assetId: 'x.mp4' });
});

test('history is capped', () => {
  const storage = memoryStorage();
  const many = Array.from({ length: MAX_RENDER_HISTORY + 5 }, (_, i) => ({ id: `j${i}`, status: JOB_STATUS.SUCCEEDED }));
  saveRenders(many, storage);
  expect(JSON.parse(storage.data[RENDER_HISTORY_KEY])).toHaveLength(MAX_RENDER_HISTORY);
  updateRenders(() => many, storage);
  expect(getRenders(storage)).toHaveLength(MAX_RENDER_HISTORY);
});

test('a saved clip plays from the asset store, otherwise from the provider link', () => {
  const assetUrl = (id) => `mokha-asset://asset/${id}`;
  expect(clipSource({ assetId: 'abc.mp4', url: 'https://r/x.mp4' }, assetUrl)).toBe('mokha-asset://asset/abc.mp4');
  expect(clipSource({ url: 'https://r/x.mp4' }, assetUrl)).toBe('https://r/x.mp4');
  expect(clipSource({}, assetUrl)).toBeNull();
});
