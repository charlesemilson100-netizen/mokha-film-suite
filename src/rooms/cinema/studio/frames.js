import { projectStore } from '../../../core/projectStore';

const loadVideo = (src, crossOrigin) => new Promise((resolve, reject) => {
    const video = document.createElement('video');
    if (crossOrigin) video.crossOrigin = 'anonymous';
    video.muted = true;
    video.preload = 'auto';
    video.onloadeddata = () => resolve(video);
    video.onerror = () => reject(new Error('The clip could not be opened to read a frame.'));
    video.src = src;
});

const seek = (video, time) => new Promise((resolve, reject) => {
    video.onseeked = () => resolve();
    video.onerror = () => reject(new Error('Could not jump to that frame.'));
    video.currentTime = time;
});

// Grabs the first or last frame of a clip and stores it as an image asset.
// Saved clips are read through a blob so the canvas never counts as cross-origin.
export async function captureFrame(job, position = 'last') {
    let src;
    let revoke = null;
    if (job.assetId) {
        const bytes = await projectStore.readAsset(job.assetId);
        const type = /\.webm$/i.test(job.assetId) ? 'video/webm' : 'video/mp4';
        src = URL.createObjectURL(new Blob([bytes], { type }));
        revoke = src;
    } else if (job.url) {
        src = job.url;
    } else {
        throw new Error('This clip has no video to take a frame from.');
    }
    try {
        const video = await loadVideo(src, !revoke);
        const duration = Number.isFinite(video.duration) ? video.duration : 0;
        await seek(video, position === 'last' ? Math.max(0, duration - 0.05) : 0);
        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/png');
        const assetId = await projectStore.putAsset(dataUrl, 'image/png');
        return { assetId, mime: 'image/png', name: `${position === 'last' ? 'Last' : 'First'} frame` };
    } finally {
        if (revoke) URL.revokeObjectURL(revoke);
    }
}
