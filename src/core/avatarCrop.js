// Square avatar crop for character library / Export Studio cast panel.

export const AVATAR_MAX_BYTES = 8 * 1024 * 1024; // soft pick limit (kept light for localStorage)
export const AVATAR_OUTPUT_SIZE = 256;

function loadImage(src) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('Could not read that image'));
        img.src = src;
    });
}

function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Could not read that file'));
        reader.readAsDataURL(file);
    });
}

/** Center-crop to a square JPEG data URL. */
export async function cropAvatarFile(file, { size = AVATAR_OUTPUT_SIZE, maxBytes = AVATAR_MAX_BYTES } = {}) {
    if (!file || !String(file.type || '').startsWith('image/')) {
        throw new Error('Pick an image file');
    }
    if (file.size > maxBytes) {
        throw new Error(`Keep avatars under ${Math.round(maxBytes / (1024 * 1024))} MB`);
    }
    const dataUrl = await readFileAsDataUrl(file);
    const img = await loadImage(dataUrl);
    const side = Math.min(img.width, img.height);
    if (side < 8) throw new Error('Image is too small');
    const sx = Math.floor((img.width - side) / 2);
    const sy = Math.floor((img.height - side) / 2);
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
    return canvas.toDataURL('image/jpeg', 0.86);
}
