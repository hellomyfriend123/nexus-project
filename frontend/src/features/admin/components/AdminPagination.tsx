import { ADMIN_PAGE_SIZE, type AdminPageInfo } from '../services/adminPagination';

interface AdminPaginationProps {
  page: number;
  pageInfo: AdminPageInfo;
  loading: boolean;
  onPageChange: (page: number) => void;
}

export function AdminPagination({ page, pageInfo, loading, onPageChange }: AdminPaginationProps) {
  const totalPages = pageInfo.totalPages;
  const firstItem = pageInfo.totalElements === 0 ? 0 : page * ADMIN_PAGE_SIZE + 1;
  const lastItem = Math.min((page + 1) * ADMIN_PAGE_SIZE, pageInfo.totalElements);

  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 18px' }}>
      <span style={{ fontSize: '13px', color: 'var(--nx-theme-muted, #64748b)' }}>
        {firstItem}–{lastItem} / {pageInfo.totalElements} · Trang {page + 1} / {Math.max(totalPages, 1)}
      </span>
      <div style={{ display: 'flex', gap: '8px' }}>
        <button
          type="button"
          className="nx-btn nx-btn-outline nx-btn-sm"
          disabled={loading || page <= 0}
          onClick={() => onPageChange(page - 1)}
        >
          Trước
        </button>
        <button
          type="button"
          className="nx-btn nx-btn-outline nx-btn-sm"
          disabled={loading || pageInfo.totalElements === 0 || page + 1 >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          Sau
        </button>
      </div>
    </div>
  );
}
