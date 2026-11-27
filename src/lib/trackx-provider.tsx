'use client';
import { useEffect } from 'react';
import { initTrackX } from './trackx-client';

export default function TrackXProvider() {
    useEffect(() => {
        initTrackX({
            apiKey: 'trx_a1ab3a0c765543998fccbfa516bc52c7',
            apiUrl: 'https://trackx-seven.vercel.app'
        });
    }, []);
    return null;
}