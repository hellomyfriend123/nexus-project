import type { ReactNode } from 'react';
import { LoadingRegion, PendingIndicator, Skeleton } from '../../../shared/components/Loading';

/** Keep filters and existing rows available while their next snapshot is requested. */
export function AdminLoadingPanel({ loading, hasData, error, columns, children }: {
  loading: boolean; hasData: boolean; error?: string | null; columns: number; children: ReactNode;
}) {
  const initial = loading && !hasData;
  const skeleton = <table className="nx-admin-table" style={{ tableLayout: 'fixed' }}><thead><tr>{Array.from({ length: columns }, (_, index) => <th key={index}><Skeleton shape="line" width="70%" height={14} /></th>)}</tr></thead>
    <tbody>{Array.from({ length: 5 }, (_, row) => <tr key={row}>{Array.from({ length: columns }, (_, column) => <td key={column}><Skeleton shape="line" width={column ? '75%' : '90%'} height={18} /></td>)}</tr>)}</tbody></table>;
  return <LoadingRegion label="Đang tải dữ liệu quản trị" state={initial ? 'initial-loading' : loading ? 'refreshing' : error ? 'error' : 'ready'} skeleton={skeleton} reveal>
    {loading && hasData && <PendingIndicator label="Đang cập nhật; dữ liệu hiện tại có thể thuộc bộ lọc trước." />}
    {error && hasData && <p className="nx-admin-stat-note" role="status">Đang hiển thị dữ liệu từ lần tải gần nhất; bộ lọc mới có thể chưa được áp dụng.</p>}
    {error && !hasData ? <p className="nx-admin-empty" role="status">Chưa tải được dữ liệu. Dùng nút Làm mới để thử lại.</p> : children}
  </LoadingRegion>;
}
