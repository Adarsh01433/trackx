'use client';

import { useState } from 'react';
import { ChevronDown } from 'lucide-react';

const FAQ_ITEMS = [
  {
    q: '1. Why is localhost not sending errors or failing on mobile devices?',
    a: 'Physical mobile devices (Expo Go, Android, iOS) cannot reach http://localhost:3000 on your laptop. Deploy TrackX to Vercel or use an HTTPS tunnel, and set NEXT_PUBLIC_TRACKX_API_URL / dsn to your live URL. Also ensure enableInDev is true if testing locally on web.',
  },
  {
    q: '2. Should I use .env.local or hardcode my API Key?',
    a: 'Always store your key in .env.local (e.g. NEXT_PUBLIC_TRACKX_API_KEY) or Vercel Environment Variables. Hardcoding keys makes key rotation painful and risks committing project keys to public repositories.',
  },
  {
    q: '3. Can I monitor multiple apps (Web, Expo, Capacitor) in one account?',
    a: 'Yes! One TrackX account supports unlimited projects (e.g. AI Workout, SKN Explorer). Each project gets its own API Key and DSN, or you can use one project API Key across Web, Capacitor, and React Native and filter by platform in the Dashboard.',
  },
  {
    q: '4. What happens when I click "Regenerate API Key"?',
    a: 'TrackX immediately replaces the project api_key in Postgres. Any SDK client still using the old key will receive 401 Unauthorized until updated with the new key.',
  },
  {
    q: '5. How does Row Level Security (RLS) protect my data?',
    a: 'Every table (projects, issues, events, logs, heartbeats) has Postgres RLS enabled using auth.uid() = user_id policies. Users can only query or modify data belonging to their own projects.',
  },
  {
    q: '6. How does the SDK offline queue work?',
    a: 'If the device is offline or a request fails after 3 exponential-backoff retries, the SDK stores the payload in localStorage (Web/Capacitor) or AsyncStorage (React Native) and automatically flushes the queue when connectivity returns.',
  },
  {
    q: '7. What is the API rate limit?',
    a: 'Ingestion endpoints (/api/track, /api/logs, /api/heartbeat) allow up to 100 requests per minute per API Key. Exceeding this returns HTTP 429 with a Retry-After header.',
  },
  {
    q: '8. How are dead clicks detected?',
    a: 'On Web and Capacitor, the SDK listens for clicks on buttons, links, and [role="button"] elements. If no DOM mutation or URL navigation occurs within 2 seconds, it logs a ui_error (dead_click).',
  },
  {
    q: '9. Why did my Vercel deployment not pick up NEXT_PUBLIC_TRACKX_API_KEY?',
    a: 'Next.js inlines NEXT_PUBLIC_* environment variables at build time. After adding or updating them in Vercel Project Settings, you must trigger a Redeploy.',
  },
  {
    q: '10. Will TrackX ever crash my host app if the server is down?',
    a: 'No. Every SDK hook, network call, storage read/write, and React Error Boundary handler is wrapped in try-catch blocks so TrackX fails silently without impacting your users.',
  },
];

export default function FaqDocsPage() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-zinc-50">Frequently Asked Questions</h1>
        <p className="mt-1 text-sm text-zinc-400">Common setup, security, and troubleshooting questions.</p>
      </div>

      <section id="questions" className="divide-y divide-zinc-800 rounded-xl border border-zinc-800 bg-[#111114]">
        {FAQ_ITEMS.map((item, idx) => {
          const isOpen = openIndex === idx;
          return (
            <div key={idx} className="px-5 py-4">
              <button
                type="button"
                onClick={() => setOpenIndex(isOpen ? null : idx)}
                className="flex w-full items-center justify-between gap-4 text-left"
              >
                <span className="text-sm font-medium text-zinc-100">{item.q}</span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-zinc-400 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                />
              </button>
              {isOpen && <p className="mt-3 text-xs leading-relaxed text-zinc-400">{item.a}</p>}
            </div>
          );
        })}
      </section>
    </div>
  );
}
