import { lazy } from 'react';

// Rooms are independent full-screen dashboards. Each one is lazy-loaded so the
// main bundle does not grow as rooms are added.
//   id:        stable identifier used by openRoom(id)
//   label:     sidebar label
//   icon:      name understood by components/ui/Icon
//   accent:    tailwind text colour class for the sidebar icon
//   component: lazy React component receiving { params, onClose, context }
//   status:    'ready' | 'preview'

const registry = [];

export function registerRoom(room) {
    if (!room || !room.id || !room.component) throw new Error('registerRoom requires id and component');
    const existing = registry.findIndex(r => r.id === room.id);
    if (existing >= 0) registry[existing] = room;
    else registry.push(room);
    return room;
}

export const getRooms = () => registry.slice();
export const getRoom = (id) => registry.find(r => r.id === id) || null;

registerRoom({
    id: 'export-studio',
    label: 'Export Studio',
    icon: 'FileDown',
    accent: 'text-emerald-500',
    status: 'ready',
    description: 'Build print-ready PDF, Word, Fountain and text documents linked to your scripts.',
    component: lazy(() => import('../rooms/export/ExportStudio'))
});

registerRoom({
    id: 'cinema-room',
    label: 'Cinema Room',
    icon: 'Clapperboard',
    accent: 'text-rose-500',
    status: 'ready',
    description: 'Write @-tagged prompts, set the camera and render clips with Seedance, Veo, Kling or your own API.',
    component: lazy(() => import('../rooms/cinema/CinemaRoom'))
});

registerRoom({
    id: 'backups',
    label: 'Backups',
    icon: 'Database',
    accent: 'text-sky-400',
    status: 'ready',
    description: 'Automatic and manual copies of your projects, stories and documents, with one-click restore.',
    component: lazy(() => import('../rooms/backups/BackupsRoom'))
});
