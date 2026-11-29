import { CAPTURE_TARGETS, buildCaptureItem, canCapture, captureLabel, composeCaptureText, deriveTitle, withSource } from './capture';

const base = { text: 'A rain-soaked alley, neon reflections.\nCamera dollies in.', title: 'Alley ref', url: 'https://example.com/post', now: 1700000000000, rand: 0.5 };

describe('capture helpers', () => {
  test('deriveTitle uses the first line, falls back to page title, truncates', () => {
    expect(deriveTitle('\n\n  First line here \nsecond', 'Page')).toBe('First line here');
    expect(deriveTitle('', 'Page title')).toBe('Page title');
    expect(deriveTitle('', '')).toBe('Captured note');
    const long = deriveTitle('x'.repeat(200), '');
    expect(long.length).toBeLessThanOrEqual(60);
    expect(long.endsWith('…')).toBe(true);
  });
  test('composeCaptureText appends the reference image', () => {
    expect(composeCaptureText({ text: 'hello', imageUrl: 'https://i/x.png' })).toBe('hello\nReference image: https://i/x.png');
    expect(composeCaptureText({ text: '', imageUrl: 'https://i/x.png' })).toBe('Reference image: https://i/x.png');
    expect(composeCaptureText({ text: '  hi  ' })).toBe('hi');
  });
  test('withSource only appends when a url exists', () => {
    expect(withSource('t', '')).toBe('t');
    expect(withSource('t', 'https://a')).toBe('t\n\nSource: https://a');
    expect(withSource('', 'https://a')).toBe('Source: https://a');
  });
  test('canCapture needs text or an image', () => {
    expect(canCapture({ text: '   ' })).toBe(false);
    expect(canCapture({ imageUrl: 'https://i' })).toBe(true);
  });
  test('captureLabel', () => {
    expect(captureLabel('note')).toBe('Scene note');
    expect(CAPTURE_TARGETS).toHaveLength(4);
  });
});

describe('buildCaptureItem', () => {
  test('prompt library item matches the custom prompt shape and keeps the url', () => {
    const item = buildCaptureItem('prompt', base);
    expect(item).toMatchObject({ title: 'Alley ref', cat: 'Captured', isCustom: true, models: ['Any'], prec: { Any: 'High' }, sourceUrl: base.url });
    expect(item.id).toMatch(/^c_prompt_/);
    expect(item.text).toContain('rain-soaked');
  });
  test('character and location carry source in their text field', () => {
    const c = buildCaptureItem('character', base);
    expect(c).toMatchObject({ name: 'Alley ref', role: 'Captured', sourceUrl: base.url });
    expect(c.appearance).toContain('Source: https://example.com/post');
    const l = buildCaptureItem('location', base);
    expect(l.description).toContain('Source: https://example.com/post');
    expect(l.id).toMatch(/^loc_/);
  });
  test('scene note creates a planning shot tagged captured', () => {
    const shot = buildCaptureItem('note', base);
    expect(shot).toMatchObject({ mode: 'video', status: 'Planning', tags: ['captured'], dialogues: [], sourceUrl: base.url });
    expect(shot.subject).toContain('Camera dollies in');
  });
  test('image capture works without text', () => {
    const item = buildCaptureItem('prompt', { imageUrl: 'https://img/x.png', title: '', url: base.url, now: 1, rand: 0 });
    expect(item.text).toBe('Reference image: https://img/x.png');
    expect(item.title).toBe('Reference image');
  });
  test('rejects empty captures and unknown targets', () => {
    expect(buildCaptureItem('prompt', { text: '  ' })).toBeNull();
    expect(buildCaptureItem('nope', base)).toBeNull();
  });
  test('ids are unique for captures in the same millisecond', () => {
    const a = buildCaptureItem('prompt', { ...base, rand: 0.1 });
    const b = buildCaptureItem('prompt', { ...base, rand: 0.9 });
    expect(a.id).not.toBe(b.id);
  });
});
