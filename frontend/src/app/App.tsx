import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import AppRoutes from './routes/AppRoutes';
import { prefetchRestoredSession } from '../services/query/prefetch';
import NexusSupportChat from '../features/ai-support/components/NexusSupportChat';
import { getSession } from '../services/auth/session';

function supportUserId() {
  const session = getSession();
  return session?.roles.some((role) => ['BUYER', 'SELLER'].includes(role.toUpperCase()))
    ? session.userId : null;
}

export default function App() {
  useEffect(() => { prefetchRestoredSession(window.location.href); }, []);
  const { pathname, search } = useLocation();
  const [supportUser, setSupportUser] = useState(supportUserId);
  const params = new URLSearchParams(search);
  const mode = params.get('mode');
  const category = params.get('categoryId');
  // Screen changes start at the top; typing a search query stays in place.
  useEffect(() => { window.scrollTo({ top: 0, left: 0, behavior: 'instant' }); }, [pathname, mode, category]);
  useEffect(() => {
    const refreshSession = () => {
      setSupportUser(supportUserId());
    };
    window.addEventListener('nexus:session-changed', refreshSession);
    window.addEventListener('storage', refreshSession);
    return () => {
      window.removeEventListener('nexus:session-changed', refreshSession);
      window.removeEventListener('storage', refreshSession);
    };
  }, []);
  return (
    <>
      <AppRoutes />
      {supportUser && <NexusSupportChat key={supportUser} />}
    </>
  );
}
