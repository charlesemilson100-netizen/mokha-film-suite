// Importing this file registers every Cinema Room video provider.
import './seedance';
import './kling';
import './veo';
import './gemini';
import { syncCustomProviders } from './custom';
import { loadConnections, subscribeConnections } from '../connections';

let started = false;

export function startProviders() {
    if (started) return;
    started = true;
    syncCustomProviders(loadConnections().custom);
    subscribeConnections(() => syncCustomProviders(loadConnections().custom));
}

startProviders();

export { syncCustomProviders };
