import React, { Suspense } from 'react';
import { getRoom } from './rooms';

class RoomErrorBoundary extends React.Component {
    constructor(props) {
        super(props);
        this.state = { error: null };
    }

    static getDerivedStateFromError(error) {
        return { error };
    }

    componentDidCatch(error, info) {
        console.error('[RoomHost] room crashed', error, info);
    }

    render() {
        if (this.state.error) {
            return (
                <div className="flex-1 flex flex-col items-center justify-center gap-3 text-center p-8">
                    <div className="text-lg font-bold text-red-500">This room hit an error</div>
                    <pre className="max-w-xl whitespace-pre-wrap text-xs text-textMuted-light dark:text-textMuted-dark">{String(this.state.error && this.state.error.message)}</pre>
                    <button onClick={this.props.onClose} className="px-4 py-2 rounded-lg bg-primary text-black font-semibold">Close room</button>
                </div>
            );
        }
        return this.props.children;
    }
}

export function RoomHost({ room, onClose, context, rightInset = 0 }) {
    if (!room) return null;
    const definition = getRoom(room.id);
    if (!definition) return null;
    const Component = definition.component;
    return (
        <div className="fixed inset-0 z-[9000] flex flex-col bg-base-light dark:bg-base-dark text-textMain-light dark:text-textMain-dark" style={rightInset ? { right: rightInset } : undefined} data-room={room.id}>
            <RoomErrorBoundary key={room.id} onClose={onClose}>
                <Suspense fallback={<div className="flex-1 flex items-center justify-center text-sm text-textMuted-light dark:text-textMuted-dark">Loading {definition.label}…</div>}>
                    <Component key={room.nonce} params={room.params || {}} onClose={onClose} context={context} />
                </Suspense>
            </RoomErrorBoundary>
        </div>
    );
}
