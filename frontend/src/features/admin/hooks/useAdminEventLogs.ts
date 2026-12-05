import { useCallback, useEffect, useRef, useState } from 'react';
import { adminEventLogApi } from '../services/admin.service';
import type { AdminEventLog, AdminEventLogSummary } from '../../../services/api/admin.contracts';
import type { PageResponse } from '../../../services/api/client';
import { ADMIN_PAGE_SIZE } from '../services/adminPagination';

export function useAdminEventLogs() {
  const [logs, setLogs] = useState<PageResponse<AdminEventLogSummary> | null>(null);
  const [keyword, setKeyword] = useState('');
  const [action, setAction] = useState('');
  const [operatorId, setOperatorId] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedLog, setSelectedLog] = useState<AdminEventLog | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const requestRevision = useRef(0);
  const detailRevision = useRef(0);

  const loadLogs = useCallback(async () => {
    const revision = ++requestRevision.current;
    const isCurrent = () => revision === requestRevision.current;
    setLoading(true);
    setError(null);
    try {
      const result = await adminEventLogApi.list({
        keyword: keyword.trim() || undefined,
        action: action.trim() || undefined,
        operatorId: operatorId.trim() || undefined,
        from: from ? new Date(from).toISOString() : undefined,
        to: to ? new Date(to).toISOString() : undefined,
        page,
        size: ADMIN_PAGE_SIZE,
      });
      if (isCurrent()) setLogs(result);
    } catch (err) {
      if (!isCurrent()) return;
      setError(err instanceof Error ? err.message : 'Không thể tải nhật ký sự kiện.');
      setLogs(null);
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }, [action, from, keyword, operatorId, page, to]);

  useEffect(() => {
    const timer = window.setTimeout(() => void loadLogs(), 250);
    return () => {
      window.clearTimeout(timer);
      requestRevision.current += 1;
    };
  }, [loadLogs]);

  const viewDetails = async (id: string) => {
    const revision = ++detailRevision.current;
    setSelectedLog(null);
    setDetailError(null);
    setDetailLoading(true);
    try {
      const result = await adminEventLogApi.getById(id);
      if (revision === detailRevision.current) setSelectedLog(result);
    } catch (err) {
      if (revision === detailRevision.current) {
        setDetailError(err instanceof Error ? err.message : 'Không thể tải chi tiết sự kiện.');
      }
    } finally {
      if (revision === detailRevision.current) setDetailLoading(false);
    }
  };

  const closeDetails = () => {
    detailRevision.current += 1;
    setSelectedLog(null);
    setDetailError(null);
    setDetailLoading(false);
  };

  return {
    logs, keyword, setKeyword, action, setAction, operatorId, setOperatorId,
    from, setFrom, to, setTo, page, setPage, loading, error, loadLogs,
    selectedLog, detailLoading, detailError, viewDetails, closeDetails,
  };
}
