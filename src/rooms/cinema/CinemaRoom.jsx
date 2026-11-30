import React from 'react';

export default function CinemaRoom({ onClose }) {
    return (
        <div className="flex-1 flex flex-col items-center justify-center gap-4">
            <div className="text-2xl font-bold">Cinema Room</div>
            <button onClick={onClose} className="px-4 py-2 rounded-lg bg-primary text-black font-semibold">Back</button>
        </div>
    );
}
