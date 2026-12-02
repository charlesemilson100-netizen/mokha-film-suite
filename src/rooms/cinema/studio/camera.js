import { OPTIONS, APERTURES, ANTI_TROPES } from '../../../data/catalog';

export const LENS_TYPES = ['Spherical prime', 'Anamorphic', 'Vintage glass', 'Zoom', 'Tilt-shift', 'Macro', 'Split diopter'];

export const COLOR_GRADES = [
    'Teal and orange', 'Bleach bypass', 'Warm pastel', 'Cold desaturated', 'High contrast monochrome',
    'Neon magenta and cyan', 'Faded 70s film', 'Natural and neutral', 'Rich saturated technicolor'
];

export const CAMERA_FIELDS = [
    { key: 'body', label: 'Camera', options: OPTIONS.cameraTypes },
    { key: 'lensType', label: 'Lens type', options: LENS_TYPES },
    { key: 'lens', label: 'Focal length', options: OPTIONS.lenses },
    { key: 'aperture', label: 'Aperture', options: APERTURES },
    { key: 'shotSize', label: 'Shot size', options: OPTIONS.shotTypes },
    { key: 'angle', label: 'Camera angle', options: OPTIONS.angles },
    { key: 'movement', label: 'Camera movement', options: OPTIONS.movements },
    { key: 'speed', label: 'Action speed', options: OPTIONS.actionSpeeds },
    { key: 'lighting', label: 'Lighting', options: OPTIONS.lighting },
    { key: 'style', label: 'Visual style', options: OPTIONS.shotStyles },
    { key: 'film', label: 'Film stock', options: OPTIONS.filmStocks.map((f) => f.name) },
    { key: 'grade', label: 'Color grade', options: COLOR_GRADES }
];

export const NEGATIVE_QUICK = ANTI_TROPES;

export const emptyCamera = () => CAMERA_FIELDS.reduce((acc, field) => ({ ...acc, [field.key]: '' }), {});

const plain = (text) => String(text || '').replace(/\s*\([^)]*\)/g, '').replace(/\s+/g, ' ').trim();

export function cameraPhrase(camera = {}) {
    const c = camera;
    const parts = [];
    const gear = [];
    if (c.body) gear.push(`Shot on ${plain(c.body)}`);
    const lens = [c.lensType && c.lensType.toLowerCase(), c.lens && plain(c.lens)].filter(Boolean).join(' ');
    if (lens) gear.push(`${gear.length ? 'with a' : 'Shot with a'} ${lens} lens`);
    if (c.aperture) gear.push(`at ${c.aperture}`);
    if (gear.length) parts.push(gear.join(' '));
    const framing = [c.shotSize && plain(c.shotSize), c.angle && `${plain(c.angle)} angle`].filter(Boolean).join(', ');
    if (framing) parts.push(framing);
    const move = [c.movement && plain(c.movement), c.speed && c.speed !== 'Normal Speed' && plain(c.speed)].filter(Boolean).join(', ');
    if (move) parts.push(`Camera: ${move}`);
    if (c.lighting) parts.push(`Lighting: ${plain(c.lighting)}`);
    if (c.style) parts.push(`Style: ${plain(c.style)}`);
    if (c.film) {
        const stock = OPTIONS.filmStocks.find((f) => f.name === c.film);
        parts.push(`Film look: ${c.film}${stock ? ` (${stock.desc.toLowerCase()})` : ''}`);
    }
    if (c.grade) parts.push(`Color grade: ${c.grade.toLowerCase()}`);
    return parts.join('. ');
}

// A shot made in the editor carries its camera choices; reuse the ones that match.
export function cameraFromSelections(selections = {}) {
    const camera = emptyCamera();
    const pick = (key, value) => { if (value) camera[key] = value; };
    pick('body', selections.camera);
    pick('lens', selections.lens);
    pick('aperture', selections.aperture);
    pick('shotSize', selections.shotType);
    pick('angle', selections.angle);
    pick('movement', selections.movement);
    pick('speed', selections.actionSpeed);
    pick('lighting', selections.lighting);
    pick('style', selections.shotStyle);
    pick('film', selections.filmStock);
    return camera;
}

export const CAMERA_PRESETS = [
    {
        id: 'cinematic',
        name: 'Cinematic drama',
        description: 'ARRI look, shallow focus, slow push-in',
        camera: { body: 'ARRI Alexa 65', lensType: 'Anamorphic', lens: '35mm Standard', aperture: 'f/2.0', shotSize: 'Medium Shot (MS)', angle: 'Eye Level', movement: 'Dolly In', speed: 'Normal Speed', lighting: 'Cinematic Rim Lighting', style: 'Cinematic', film: 'Kodak Vision3 500T', grade: 'Teal and orange' },
        ratio: '16:9'
    },
    {
        id: 'noir',
        name: 'Film noir',
        description: 'Black and white, hard shadows, low key',
        camera: { body: 'Vintage 35mm Film', lensType: 'Vintage glass', lens: '50mm Prime', aperture: 'f/2.8', shotSize: 'Close-Up (CU)', angle: 'Low Angle', movement: 'Static / Tripod', speed: 'Normal Speed', lighting: 'Low Key (Dark/Moody)', style: 'Film Noir', film: 'Ilford HP5', grade: 'High contrast monochrome' },
        ratio: '16:9'
    },
    {
        id: 'handheld',
        name: 'Handheld documentary',
        description: 'Natural light, shaky and close',
        camera: { body: 'Sony A7S III', lensType: 'Zoom', lens: '35mm Standard', aperture: 'f/4.0', shotSize: 'Medium Shot (MS)', angle: 'Eye Level', movement: 'Handheld / Shaky', speed: 'Normal Speed', lighting: 'Natural Daylight', style: 'Documentary', film: '', grade: 'Natural and neutral' },
        ratio: '16:9'
    },
    {
        id: 'portrait',
        name: 'Vertical portrait',
        description: 'Phone-friendly 9:16, creamy background',
        camera: { body: 'Canon EOS R5', lensType: 'Spherical prime', lens: '85mm Portrait', aperture: 'f/1.4', shotSize: 'Close-Up (CU)', angle: 'Eye Level', movement: 'Static / Tripod', speed: 'Normal Speed', lighting: 'Golden Hour', style: 'Photorealistic', film: 'Kodak Portra 400', grade: 'Warm pastel' },
        ratio: '9:16'
    },
    {
        id: 'epic',
        name: 'Epic establishing shot',
        description: 'Drone, wide, golden hour',
        camera: { body: 'DJI Mavic 3 (Drone)', lensType: 'Spherical prime', lens: '24mm Wide', aperture: 'f/5.6', shotSize: 'Extreme Wide Shot (EWS)', angle: 'High Angle', movement: 'Drone Fly-Through', speed: 'Normal Speed', lighting: 'Golden Hour', style: 'Sci-Fi Epic', film: '', grade: 'Rich saturated technicolor' },
        ratio: '16:9'
    },
    {
        id: 'neon',
        name: 'Neon night',
        description: 'Cyberpunk streets, slow motion',
        camera: { body: 'RED V-Raptor', lensType: 'Anamorphic', lens: '35mm Standard', aperture: 'f/1.4', shotSize: 'Medium Shot (MS)', angle: 'Low Angle', movement: 'Tracking / Follow', speed: 'Slow Motion', lighting: 'Neon / Cyberpunk', style: 'Cyberpunk', film: 'Fujifilm CineStill 800T', grade: 'Neon magenta and cyan' },
        ratio: '21:9'
    }
];
