import { useState, useEffect, useCallback, useRef } from 'react';
import { adminNotify } from '../../../roles/administrator/layouts/AdminLayout';
import { adminUsersApi } from '../services/admin.service';
import { ADMIN_PAGE_SIZE, EMPTY_ADMIN_PAGE_INFO, type AdminPageInfo } from '../services/adminPagination';
import type {
  UserStatus,
} from '../types/admin.types';
import type { DetailedAdminUser } from '../types/users.types';

export function useAdminUsers() {
  const [users, setUsers] = useState<DetailedAdminUser[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [searchKeyword, setSearchKeywordState] = useState('');
  const [statusFilter, setStatusFilterState] = useState<string>('ALL');
  const [roleFilter, setRoleFilterState] = useState<string>('ALL');
  const [page, setPageState] = useState(0);
  const [pageInfo, setPageInfo] = useState<AdminPageInfo>(EMPTY_ADMIN_PAGE_INFO);
  const [selectedUser, setSelectedUser] = useState<DetailedAdminUser | null>(null);
  const [showStatusModal, setShowStatusModal] = useState(false);
  const [targetStatus, setTargetStatus] = useState<UserStatus>('ACTIVE');
  const [actionLoading, setActionLoading] = useState(false);

  const requestRevision = useRef(0);
  const detailRevision = useRef(0);

  const setSearchKeyword = useCallback((value: string) => {
    setPageState(0);
    setSearchKeywordState(value);
  }, []);
  const setStatusFilter = useCallback((value: string) => {
    setPageState(0);
    setStatusFilterState(value);
  }, []);
  const setRoleFilter = useCallback((value: string) => {
    setPageState(0);
    setRoleFilterState(value);
  }, []);
  const setPage = useCallback((value: number) => setPageState(value), []);

  const fetchUsers = useCallback(async () => {
    const revision = ++requestRevision.current;
    const isCurrent = () => revision === requestRevision.current;
    setLoading(true);
    setError(null);
    try {
      const response = await adminUsersApi.list({ keyword: searchKeyword.trim() || undefined,
        status: statusFilter === 'ALL' ? undefined : (statusFilter as UserStatus),
        role: roleFilter === 'ALL' ? undefined : roleFilter, page, size: ADMIN_PAGE_SIZE });
      if (!isCurrent()) return;

      if (response && Array.isArray(response.content)) {
        setUsers(response.content);
        setPageInfo(response);
      } else {
        setUsers([]);
        setPageInfo(EMPTY_ADMIN_PAGE_INFO);
      }
    } catch (error) {
      if (!isCurrent()) return;
      setError(error instanceof Error ? error.message : 'Không thể tải dữ liệu.');
      setUsers([]);
      setPageInfo(EMPTY_ADMIN_PAGE_INFO);
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }, [searchKeyword, statusFilter, roleFilter, page]);

  useEffect(() => {
    const debounceTimer = setTimeout(() => {
      fetchUsers();
    }, 300);
    return () => {
      clearTimeout(debounceTimer);
      requestRevision.current += 1;
      detailRevision.current += 1;
    };
  }, [fetchUsers]);

  // Task U-2: View user details via API
  const handleViewDetails = async (user: DetailedAdminUser) => {
    const revision = ++detailRevision.current;
    setSelectedUser(user);
    try {
      const freshData = await adminUsersApi.getById(user.id);
      if (revision !== detailRevision.current) return;
      if (freshData) {
        setSelectedUser({
          ...user,
          ...freshData,
          phone: (freshData as any).phone || user.phone || user.phoneNumber,
          phoneNumber: (freshData as any).phone || user.phoneNumber || user.phone,
          roles: (freshData as any).roles || user.roles,
        } as DetailedAdminUser);
      }
    } catch (error) {
      if (revision !== detailRevision.current) return;
      setError(error instanceof Error ? error.message : 'Không thể tải chi tiết.');
    }
  };

  // Task U-3: Change status via API
  const handleOpenStatusModal = (user: DetailedAdminUser) => {
    detailRevision.current += 1;
    setSelectedUser(user);
    setTargetStatus(user.status);
    setShowStatusModal(true);
  };

  const handleUpdateStatus = async () => {
    if (!selectedUser) return;
    setActionLoading(true);
    try {
      await adminUsersApi.updateStatus(selectedUser.id, targetStatus);
      adminNotify.success(
        'Đã cập nhật trạng thái tài khoản',
        `${selectedUser.fullName} → ${targetStatus}`,
      );
      setShowStatusModal(false);
      fetchUsers();
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : 'Lỗi từ Backend';
      adminNotify.error('Không thể cập nhật trạng thái người dùng', errorMsg);
    } finally {
      setActionLoading(false);
    }
  };

  return { users, setUsers, error, setError, loading, setLoading, searchKeyword, setSearchKeyword, statusFilter, setStatusFilter, roleFilter, setRoleFilter, page, setPage, pageInfo, selectedUser, setSelectedUser, showStatusModal, setShowStatusModal, targetStatus, setTargetStatus, actionLoading, setActionLoading, fetchUsers, handleViewDetails, handleOpenStatusModal, handleUpdateStatus };
}
