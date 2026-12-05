import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { completeGoogleSignIn } from '../../../services/api/auth';
import { googlePopupChannelKey } from './useGooglePopup';

export function useGoogleCallback() {
  const navigate = useNavigate();
  const task = useRef<Promise<Awaited<ReturnType<typeof completeGoogleSignIn>> | null> | null>(null);
  const mounted = useRef(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true; mounted.current = true;
    if (!task.current) {
      const search = window.location.search;
      // Remove the one-time code before requests, error rendering or navigation.
      window.history.replaceState(null, '', window.location.pathname);
      task.current = (async () => {
        const channelName = window.sessionStorage.getItem(googlePopupChannelKey);
        if (!channelName) return completeGoogleSignIn(search, () => mounted.current);

        const channel = new BroadcastChannel(channelName);
        try { channel.postMessage(search); }
        finally { channel.close(); }
        window.close();
        return null;
      })();
    }
    task.current.then(result => {
      if (active && result) navigate(result.role === 'seller' ? '/seller-hub' : '/', { replace: true });
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; mounted.current = false; };
  }, [navigate]);
  return { failed };
}
