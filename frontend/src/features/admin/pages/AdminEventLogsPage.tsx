import { AdminEventLogsView } from '../components/AdminEventLogsView';
import { useAdminEventLogs } from '../hooks/useAdminEventLogs';

export function AdminEventLogsPage() {
  return <AdminEventLogsView {...useAdminEventLogs()} />;
}

export default AdminEventLogsPage;
