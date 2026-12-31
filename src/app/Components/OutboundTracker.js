'use client';

// Installs the site-wide outbound_click listener (fleet #10980). Renders nothing.
import { useEffect } from 'react';
import { installOutboundTracking } from '@/lib/track';

export default function OutboundTracker() {
  useEffect(() => { installOutboundTracking(); }, []);
  return null;
}
