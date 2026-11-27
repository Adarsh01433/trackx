export interface DocsHeading {
  id: string;
  label: string;
}

export interface DocsPageMeta {
  href: string;
  title: string;
  section: string;
  description: string;
  readingTime: string;
  lastUpdated: string;
  keywords: string[];
  headings: DocsHeading[];
}

export interface DocsSection {
  title: string;
  items: DocsPageMeta[];
}

export const DOCS_SECTIONS: DocsSection[] = [
  {
    title: 'Getting Started',
    items: [
      {
        href: '/docs',
        title: 'Overview',
        section: 'Getting Started',
        description: 'TrackX in 5 minutes — monitor Web, Mobile, and Capacitor apps from one dashboard.',
        readingTime: '3 min read',
        lastUpdated: 'Nov 27, 2026',
        keywords: ['overview', 'intro', 'architecture', 'demo', 'web', 'mobile', 'capacitor'],
        headings: [
          { id: 'hero', label: 'TrackX in 5 minutes' },
          { id: 'platforms', label: 'Supported Platforms' },
          { id: 'architecture', label: 'How TrackX Works' },
          { id: 'live-demo', label: 'Live Demo' },
        ],
      },
      {
        href: '/docs/quickstart',
        title: 'Quickstart',
        section: 'Getting Started',
        description: 'Go from zero to real-time error monitoring in 3 steps.',
        readingTime: '4 min read',
        lastUpdated: 'Nov 27, 2026',
        keywords: ['quickstart', 'setup', 'api key', 'install', 'verify', 'test connection'],
        headings: [
          { id: 'step-1', label: '1. Create Project' },
          { id: 'step-2', label: '2. Install SDK' },
          { id: 'step-3', label: '3. Verify Connection' },
        ],
      },
    ],
  },
  {
    title: 'Frameworks',
    items: [
      {
        href: '/docs/nextjs',
        title: 'Next.js (App Router)',
        section: 'Frameworks',
        description: 'Automatic client error capture, Error Boundary, fetch & dead-click monitoring.',
        readingTime: '5 min read',
        lastUpdated: 'Nov 27, 2026',
        keywords: ['nextjs', 'next.js', 'react', 'error boundary', 'layout.tsx', 'vercel', 'env'],
        headings: [
          { id: 'step-1', label: 'Step 1: trackx-client.js' },
          { id: 'step-2', label: 'Step 2: trackx-provider.tsx' },
          { id: 'step-3', label: 'Step 3: app/layout.tsx Diff' },
          { id: 'step-4', label: 'Step 4: .env.local' },
          { id: 'step-5', label: 'Step 5: How to Test' },
          { id: 'common-mistakes', label: 'Common Mistakes' },
        ],
      },
      {
        href: '/docs/react-native',
        title: 'React Native / Expo',
        section: 'Frameworks',
        description: 'Global ErrorUtils handler, AsyncStorage offline queue, and 5-minute heartbeats.',
        readingTime: '5 min read',
        lastUpdated: 'Nov 27, 2026',
        keywords: ['react native', 'expo', 'asyncstorage', 'errorutils', 'mobile', 'ios', 'android'],
        headings: [
          { id: 'app-js', label: 'App.js Setup' },
          { id: 'offline-queue', label: 'AsyncStorage Offline Queue' },
          { id: 'global-handler', label: 'ErrorUtils Global Handler' },
          { id: 'real-device', label: 'Test on Real Device' },
        ],
      },
      {
        href: '/docs/capacitor',
        title: 'Capacitor (Ionic)',
        section: 'Frameworks',
        description: 'Native device metadata with @capacitor/device, @capacitor/app, and cap sync.',
        readingTime: '4 min read',
        lastUpdated: 'Nov 27, 2026',
        keywords: ['capacitor', 'ionic', 'android', 'ios', 'cap sync', 'device plugin'],
        headings: [
          { id: 'main-ts', label: 'main.ts Setup' },
          { id: 'plugins', label: 'Device & App Plugins' },
          { id: 'cap-sync', label: 'Sync & Build' },
          { id: 'test-device', label: 'Test on Android / iOS' },
        ],
      },
      {
        href: '/docs/vanilla-js',
        title: 'Vanilla JS / HTML',
        section: 'Frameworks',
        description: 'Zero-build single <script> tag CDN integration for plain HTML sites.',
        readingTime: '2 min read',
        lastUpdated: 'Nov 27, 2026',
        keywords: ['vanilla', 'html', 'cdn', 'script', 'sdk.js'],
        headings: [
          { id: 'cdn-tag', label: 'Single Script Tag' },
          { id: 'manual-capture', label: 'Manual Capture' },
        ],
      },
    ],
  },
  {
    title: 'Reference & Help',
    items: [
      {
        href: '/docs/api-reference',
        title: 'API Reference',
        section: 'Reference & Help',
        description: 'REST endpoints, request/response schemas, rate limits, and error codes.',
        readingTime: '6 min read',
        lastUpdated: 'Nov 27, 2026',
        keywords: ['api', 'track', 'logs', 'heartbeat', 'rate limit', '401', '429', '400', '500'],
        headings: [
          { id: 'endpoints', label: 'Endpoints Overview' },
          { id: 'post-track', label: 'POST /api/track' },
          { id: 'post-logs', label: 'POST /api/logs' },
          { id: 'post-heartbeat', label: 'POST /api/heartbeat' },
          { id: 'rate-limits', label: 'Rate Limits & Errors' },
        ],
      },
      {
        href: '/docs/faq',
        title: 'FAQ',
        section: 'Reference & Help',
        description: 'Answers to common questions about localhost, RLS, API keys, and offline queues.',
        readingTime: '4 min read',
        lastUpdated: 'Nov 27, 2026',
        keywords: ['faq', 'localhost', 'env', 'rls', 'regenerate', 'offline', 'projects'],
        headings: [{ id: 'questions', label: 'Frequently Asked Questions' }],
      },
    ],
  },
];

export const ALL_DOCS_PAGES: DocsPageMeta[] = DOCS_SECTIONS.flatMap((s) => s.items);
