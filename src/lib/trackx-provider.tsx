'use client';
import { useEffect } from 'react';
import { initTrackX } from './trackx-client';

export default function TrackXProvider() {
    useEffect(() => {
        initTrackX({
            apiKey: process.env.NEXT_PUBLIC_TRACKX_API_KEY || '',
            apiUrl: process.env.NEXT_PUBLIC_TRACKX_API_URL || 'https://trackx-seven.vercel.app'
        });
    }, []);
    return null;
}