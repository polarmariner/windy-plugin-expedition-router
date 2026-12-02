import type { ExternalPluginConfig } from '@windy/interfaces';

const config: ExternalPluginConfig = {
    name: 'windy-plugin-expedition-router',
    version: '1.0.8',
    title: 'Marine Passage Planner',
    icon: '🧭',
    description: 'Route planning and weather table for expedition vessels with optional local NMEA positioning.',
    author: 'Julian McGale',
    repository: 'https://github.com/polarmariner/windy-plugin-expedition-router',
    homepage: 'https://www.julianmcgale.com',
    desktopUI: 'rhpane',
    desktopWidth: 310,
    mobileUI: 'fullscreen',
    routerPath: '/expedition-router',
    private: false,
};

export default config;