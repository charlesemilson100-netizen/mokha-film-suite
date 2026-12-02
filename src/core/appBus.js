// A small in-process event bus that lets rooms, editors and the Studio Browser
// talk to each other without threading callbacks through App.jsx.

export const BUS_EVENTS = Object.freeze({
    OPEN_ROOM: 'room:open',
    CLOSE_ROOM: 'room:close',
    SEND_TO_BROWSER: 'browser:send',
    INSERT_INTO_EDITOR: 'editor:insert',
    DOCUMENT_CHANGED: 'document:changed',
    ADD_EXPORT_NOTE: 'export:add-note',
    // Prefer this while Export Studio is open: paste into the selected block when possible.
    APPLY_EXPORT_BROWSER_TEXT: 'export:apply-browser-text'
});

export function createBus() {
    const handlers = new Map();
    return {
        on(event, fn) {
            if (!handlers.has(event)) handlers.set(event, new Set());
            handlers.get(event).add(fn);
            return () => handlers.get(event) && handlers.get(event).delete(fn);
        },
        once(event, fn) {
            const off = this.on(event, (payload) => { off(); fn(payload); });
            return off;
        },
        emit(event, payload) {
            const set = handlers.get(event);
            if (!set || set.size === 0) return 0;
            Array.from(set).forEach(fn => {
                try { fn(payload); } catch (e) { console.error(`[appBus] ${event} handler failed`, e); }
            });
            return set.size;
        },
        listenerCount: (event) => (handlers.get(event) ? handlers.get(event).size : 0)
    };
}

export const appBus = createBus();

export const openRoom = (id, params = {}) => appBus.emit(BUS_EVENTS.OPEN_ROOM, { id, params });
export const closeRoom = (id) => appBus.emit(BUS_EVENTS.CLOSE_ROOM, { id });
export const sendToBrowser = (payload) => appBus.emit(BUS_EVENTS.SEND_TO_BROWSER, payload);
export const insertIntoEditor = (text, options = {}) => appBus.emit(BUS_EVENTS.INSERT_INTO_EDITOR, { text, ...options });
