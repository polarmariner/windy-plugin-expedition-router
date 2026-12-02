import type { ExternalPluginConfig } from '@windy/interfaces';

const config: ExternalPluginConfig = {
    name: 'windy-plugin-expedition-router',
    version: '1.0.0',
    icon: '🧭',
    title: 'Marine Passage Planner',
    description: 'Offshore & coastal passage planning with per-leg speeds, DDM waypoints, split wave/swell, ocean currents, tides, and PDF export.',
    author: 'Julian McGale (julianmcgale.com)',
    desktopUI: 'embedded',
    mobileUI: 'small',
    routerPath: '/expedition-router',
    private: false,
};

export default config;