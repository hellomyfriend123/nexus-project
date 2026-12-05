import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { beginGoogleSignIn, cancelGoogleSignIn, completeGoogleSignIn } from '../../../services/api/auth';
import { notify } from '../../../shared/components/Toast';
import type { AuthRole } from '../types/auth';

export const googlePopupChannelKey = 'nexus.auth.google-popup-channel';
const popupTimeout = 15 * 60 * 1000;

export function useGooglePopup() {
  const navigate = useNavigate();
  const [pending, setPending] = useState(false);
  const stop = useRef<(() => void) | null>(null);

  useEffect(() => () => stop.current?.(), []);

  function cancel() {
    stop.current?.();
    setPending(false);
  }

  function start(role: AuthRole, remember: boolean) {
    if (stop.current) return;
    let popup: Window | null = null;
    let channel: BroadcastChannel | undefined;
    try {
      if (typeof BroadcastChannel === 'function' && typeof crypto.randomUUID === 'function') {
        popup = window.open('', '_blank', 'popup,width=520,height=680');
      }
      const url = beginGoogleSignIn(role, remember);
      if (!popup) {
        window.location.assign(url);
        return;
      }

      // The random channel survives cross-origin window isolation during Google sign-in.
      const channelName = googlePopupChannelKey + ':' + crypto.randomUUID();
      const relay = new BroadcastChannel(channelName);
      channel = relay;
      const googleWindow = popup;
      googleWindow.sessionStorage.setItem(googlePopupChannelKey, channelName);
      googleWindow.opener = null;

      let active = true;
      const timer = window.setTimeout(() => {
        cancel();
        notify.error('Phiên đăng nhập Google đã hết hạn. Vui lòng thử lại.');
      }, popupTimeout);
      stop.current = () => {
        active = false;
        window.clearTimeout(timer);
        relay.close();
        googleWindow.close();
        cancelGoogleSignIn();
        stop.current = null;
      };
      relay.onmessage = async ({ data }) => {
        if (!active || typeof data !== 'string') return;
        relay.onmessage = null;
        try {
          const { role: signedInRole } = await completeGoogleSignIn(data, () => active);
          if (!active) return;
          cancel();
          navigate(signedInRole === 'seller' ? '/seller-hub' : '/', { replace: true });
        } catch {
          if (!active) return;
          cancel();
          notify.error('Không thể đăng nhập Google. Vui lòng thử lại.');
        }
      };

      googleWindow.location.replace(url);
      setPending(true);
    } catch {
      cancel();
      channel?.close();
      popup?.close();
      cancelGoogleSignIn();
      notify.error('Không thể mở đăng nhập Google. Vui lòng kiểm tra cài đặt trình duyệt và thử lại.');
    }
  }

  return { pending, start, cancel };
}
