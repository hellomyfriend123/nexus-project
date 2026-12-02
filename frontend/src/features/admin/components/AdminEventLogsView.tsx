import AdminModal from './AdminModal';
import type { useAdminEventLogs } from '../hooks/useAdminEventLogs';

export function AdminEventLogsView(model: ReturnType<typeof useAdminEventLogs>) {
  const {
    logs, keyword, setKeyword, action, setAction, operatorId, setOperatorId,
    from, setFrom, to, setTo, page, setPage, loading, error, loadLogs,
    selectedLog, detailLoading, detailError, viewDetails, closeDetails,
  } = model;
  const totalPages = logs?.totalPages ?? 0;

  return (
    <div>
      <div className="nx-page-header">
        <div>
          <h1 className="nx-page-title">Nhật ký sự kiện</h1>
          <p className="nx-page-subtitle">Tra cứu các hoạt động và xem chi tiết dữ liệu sự kiện.</p>
        </div>
        <button type="button" className="nx-btn nx-btn-outline" onClick={() => void loadLogs()} disabled={loading}>
          <i className={`bi bi-arrow-clockwise ${loading ? 'spin' : ''}`} aria-hidden="true"></i>{' '}
          {loading ? 'Đang tải...' : 'Làm mới'}
        </button>
      </div>

      {error && <div className="alert alert-danger" role="alert">{error}</div>}

      <div className="nx-admin-card">
        <div className="nx-filter-bar" style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
          <input aria-label="Tìm trong nhật ký" placeholder="Tìm nội dung..." value={keyword} onChange={(e) => { setKeyword(e.target.value); setPage(0); }} />
          <input aria-label="Lọc theo hành động" placeholder="Hành động" value={action} onChange={(e) => { setAction(e.target.value); setPage(0); }} />
          <input aria-label="Lọc theo mã người thao tác" placeholder="Mã người thao tác" value={operatorId} onChange={(e) => { setOperatorId(e.target.value); setPage(0); }} />
          <label style={{ fontSize: '12px', color: '#64748b' }}>Từ <input aria-label="Từ thời điểm" type="datetime-local" value={from} onChange={(e) => { setFrom(e.target.value); setPage(0); }} /></label>
          <label style={{ fontSize: '12px', color: '#64748b' }}>Đến <input aria-label="Đến thời điểm" type="datetime-local" value={to} onChange={(e) => { setTo(e.target.value); setPage(0); }} /></label>
        </div>

        <div className="nx-table-container">
          <table className="nx-admin-table">
            <thead>
              <tr><th>Thời gian</th><th>Hành động</th><th>Nội dung</th><th>Mã người thao tác</th><th>Chi tiết</th></tr>
            </thead>
            <tbody>
              {logs?.content.length ? logs.content.map((log) => (
                <tr key={log.id}>
                  <td style={{ whiteSpace: 'nowrap' }}>{new Date(log.createdAt).toLocaleString('vi-VN')}</td>
                  <td><span className="nx-badge nx-badge-primary">{log.action}</span></td>
                  <td>{log.message}</td>
                  <td><code>{log.operatorId || '—'}</code></td>
                  <td>
                    <button type="button" className="nx-btn nx-btn-outline nx-btn-sm" onClick={() => void viewDetails(log.id)}>
                      Xem chi tiết
                    </button>
                  </td>
                </tr>
              )) : (
                <tr><td colSpan={5} style={{ textAlign: 'center', padding: '36px', color: '#64748b' }}>
                  {loading ? 'Đang tải nhật ký sự kiện...' : 'Không tìm thấy sự kiện nào.'}
                </td></tr>
              )}
            </tbody>
          </table>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 18px' }}>
          <span style={{ fontSize: '13px', color: '#64748b' }}>
            {logs ? `${logs.totalElements} sự kiện · Trang ${page + 1} / ${Math.max(totalPages, 1)}` : ''}
          </span>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button type="button" className="nx-btn nx-btn-outline nx-btn-sm" disabled={loading || page <= 0} onClick={() => setPage(page - 1)}>Trước</button>
            <button type="button" className="nx-btn nx-btn-outline nx-btn-sm" disabled={loading || !logs || logs.last} onClick={() => setPage(page + 1)}>Sau</button>
          </div>
        </div>
      </div>

      <AdminModal isOpen={Boolean(selectedLog || detailLoading || detailError)} onClose={closeDetails} title="Chi tiết sự kiện" maxWidth="760px">
        {detailLoading && <p role="status">Đang tải chi tiết...</p>}
        {detailError && <div className="alert alert-danger" role="alert">{detailError}</div>}
        {selectedLog && (
          <div style={{ display: 'grid', gap: '12px', fontSize: '13px' }}>
            <div><strong>Hành động:</strong> {selectedLog.action}</div>
            <div><strong>Nội dung:</strong> {selectedLog.message}</div>
            <div><strong>Người thao tác:</strong> <code>{selectedLog.operatorId || '—'}</code></div>
            <div><strong>Thời gian:</strong> {new Date(selectedLog.createdAt).toLocaleString('vi-VN')}</div>
            <div>
              <strong>Payload</strong>
              <pre style={{ marginTop: '6px', padding: '12px', borderRadius: '6px', background: '#f8fafc', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                {selectedLog.payload || 'Không có dữ liệu payload.'}
              </pre>
            </div>
          </div>
        )}
      </AdminModal>
    </div>
  );
}
