import { Outlet } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { getSession } from '../../../services/auth/session';
import { sessionCacheScope } from '../../../services/query';
import AccountLayout from '../../../shared/components/AccountLayout/AccountLayout';
import type { AccountMenuItem } from '../../../shared/components/AccountLayout';

interface AccountLayoutRouteProps {
  items: AccountMenuItem[];
  label: string;
}

/** Wraps the account sub-routes in one shared frame; the route file supplies the menu. */
export default function AccountLayoutRoute({ items, label }: AccountLayoutRouteProps) {
  const [identity, setIdentity] = useState(() => JSON.stringify(sessionCacheScope()));
  useEffect(() => {
    let expiry: ReturnType<typeof setTimeout> | undefined;
    const sync = () => {
      window.clearTimeout(expiry);
      setIdentity(JSON.stringify(sessionCacheScope()));
      const session = getSession();
      if (session) expiry = window.setTimeout(sync, Math.min(Math.max(Date.parse(session.expiresAt) - Date.now(), 1), 2147483647));
    };
    const storage = (event: StorageEvent) => { if (event.key === null || event.key === 'nexus.auth.session') sync(); };
    sync();
    window.addEventListener('nexus:session-changed', sync);
    window.addEventListener('storage', storage);
    return () => { window.clearTimeout(expiry); window.removeEventListener('nexus:session-changed', sync); window.removeEventListener('storage', storage); };
  }, []);
  return (
      <AccountLayout items={items} label={label}>
        <Outlet key={identity} />
      </AccountLayout>
  );
}
