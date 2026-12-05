import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Order } from '../../../services/api/seller';
import type { SellerHubState } from '../hooks/useSellerHub';
import { formatSellerMoney } from '../constants/sellerHub.constants';

type ChartGranularity = 'day' | 'month';
type OrderScope = 'valid' | 'completed';

interface RevenueRow {
  id: string;
  orderNumber: string;
  status: string;
  createdAt: string;
  subtotal: number;
  discount: number;
  shippingFee: number;
  netRevenue: number;
  cost: number;
  profit: number;
}

interface ChartPoint {
  key: string;
  label: string;
  revenue: number;
  profit: number;
  cost: number;
  orders: number;
}

const ORDER_STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  PENDING: { label: 'Chờ xác nhận', cls: 'bg-warning-subtle text-dark' },
  CONFIRMED: { label: 'Đã xác nhận', cls: 'bg-info-subtle text-primary' },
  SHIPPING: { label: 'Đang giao', cls: 'bg-primary-subtle text-primary' },
  COMPLETED: { label: 'Hoàn thành', cls: 'bg-success-subtle text-success' },
  CANCELLED: { label: 'Đã hủy', cls: 'bg-danger-subtle text-danger' },
};

function formatCompactVnd(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(1)}tỷ`;
  if (abs >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}tr`;
  if (abs >= 1_000) return `${Math.round(value / 1_000)}k`;
  return String(Math.round(value));
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function toDayKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

function toMonthKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}`;
}

export default function RevenueTab({ hub }: { hub: SellerHubState }) {
  const [granularity, setGranularity] = useState<ChartGranularity>('day');
  const [scope, setScope] = useState<OrderScope>('valid');
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  // Fallback costPrice theo productId nếu dòng đơn không gắn skuId.
  const costByProductId = useMemo(() => {
    const map = new Map<string, number>();
    for (const sku of hub.skusMap.values()) {
      if (sku.costPrice != null && Number.isFinite(Number(sku.costPrice))) {
        const current = map.get(sku.productId);
        const next = Number(sku.costPrice);
        if (current === undefined || next < current) map.set(sku.productId, next);
      }
    }
    return map;
  }, [hub.skusMap]);

  const rows = useMemo<RevenueRow[]>(() => {
    const filteredOrders = hub.revenueOrders.filter((order: Order) =>
      scope === 'completed' ? order.status === 'COMPLETED' : order.status !== 'CANCELLED',
    );
    return filteredOrders.map((order) => {
      const subtotal = Number(order.subtotal ?? order.totalAmount ?? 0);
      const discount = Number(order.discount ?? 0);
      const shippingFee = Number(order.shippingFee ?? 0);
      // Doanh thu người bán nhận không tính phí vận chuyển.
      const netRevenue = Math.max(0, subtotal - discount);
      const cost = (order.items ?? []).reduce((sum, item) => {
        const skuCost = item.skuId ? hub.skusMap.get(item.skuId)?.costPrice : undefined;
        const unitCost =
          skuCost != null && Number.isFinite(Number(skuCost))
            ? Number(skuCost)
            : (costByProductId.get(item.productId) ?? 0);
        return sum + unitCost * item.quantity;
      }, 0);
      const profit = netRevenue - cost;
      return {
        id: order.id,
        orderNumber: order.orderNumber,
        status: order.status,
        createdAt: order.createdAt,
        subtotal,
        discount,
        shippingFee,
        netRevenue,
        cost,
        profit,
      };
    });
  }, [hub.revenueOrders, hub.skusMap, costByProductId, scope]);

  const totals = useMemo(() => {
    return rows.reduce(
      (acc, r) => ({
        netRevenue: acc.netRevenue + r.netRevenue,
        cost: acc.cost + r.cost,
        profit: acc.profit + r.profit,
        shippingFee: acc.shippingFee + r.shippingFee,
        orders: acc.orders + 1,
      }),
      { netRevenue: 0, cost: 0, profit: 0, shippingFee: 0, orders: 0 },
    );
  }, [rows]);

  const marginPercent =
    totals.netRevenue > 0 ? ((totals.profit / totals.netRevenue) * 100).toFixed(1) : '0.0';

  const chartPoints = useMemo<ChartPoint[]>(() => {
    const today = new Date();
    const buckets: ChartPoint[] = [];
    const byKey = new Map<string, ChartPoint>();

    if (granularity === 'day') {
      const days = 14;
      for (let i = days - 1; i >= 0; i--) {
        const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
        const key = toDayKey(d);
        const point: ChartPoint = {
          key,
          label: `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}`,
          revenue: 0,
          profit: 0,
          cost: 0,
          orders: 0,
        };
        buckets.push(point);
        byKey.set(key, point);
      }
      for (const r of rows) {
        const d = new Date(r.createdAt);
        if (Number.isNaN(d.getTime())) continue;
        const point = byKey.get(toDayKey(d));
        if (point) {
          point.revenue += r.netRevenue;
          point.profit += r.profit;
          point.cost += r.cost;
          point.orders += 1;
        }
      }
    } else {
      const months = 12;
      for (let i = months - 1; i >= 0; i--) {
        const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
        const key = toMonthKey(d);
        const point: ChartPoint = {
          key,
          label: `T${d.getMonth() + 1}/${String(d.getFullYear()).slice(-2)}`,
          revenue: 0,
          profit: 0,
          cost: 0,
          orders: 0,
        };
        buckets.push(point);
        byKey.set(key, point);
      }
      for (const r of rows) {
        const d = new Date(r.createdAt);
        if (Number.isNaN(d.getTime())) continue;
        const point = byKey.get(toMonthKey(d));
        if (point) {
          point.revenue += r.netRevenue;
          point.profit += r.profit;
          point.cost += r.cost;
          point.orders += 1;
        }
      }
    }
    return buckets;
  }, [rows, granularity]);

  const maxChartValue = useMemo(() => {
    let max = 0;
    for (const p of chartPoints) {
      max = Math.max(max, p.revenue, Math.abs(p.profit));
    }
    return max > 0 ? max : 100_000;
  }, [chartPoints]);

  const activePoint =
    chartPoints.find((p) => p.key === hoveredKey) ??
    [...chartPoints].reverse().find((p) => p.orders > 0) ??
    chartPoints[chartPoints.length - 1];

  const chartWidth = 760;
  const chartHeight = 250;
  const padLeft = 56;
  const padRight = 16;
  const padTop = 18;
  const padBottom = 34;
  const innerWidth = chartWidth - padLeft - padRight;
  const innerHeight = chartHeight - padTop - padBottom;
  const groupWidth = innerWidth / Math.max(1, chartPoints.length);
  const barWidth = Math.max(8, Math.min(20, groupWidth * 0.34));

  return (
    <section
      role="tabpanel"
      id="hub-panel-reports"
      aria-labelledby="hub-tab-reports"
      className="nx-seller-panel"
    >
      <div className="nx-seller-panel-heading d-flex flex-wrap justify-content-between align-items-center gap-3">
        <div>
          <h2>Doanh thu &amp; Lợi nhuận</h2>
          <p className="mb-0">
            Tính tiền hàng thực nhận (không tính phí vận chuyển) và tiền lời dựa trên giá gốc SKU.
          </p>
        </div>
        <div className="d-flex flex-wrap gap-2">
          <button
            type="button"
            className={`nx-seller-chip ${scope === 'valid' ? 'is-active' : ''}`}
            onClick={() => setScope('valid')}
          >
            Tất cả đơn hợp lệ (trừ Đã hủy)
          </button>
          <button
            type="button"
            className={`nx-seller-chip ${scope === 'completed' ? 'is-active' : ''}`}
            onClick={() => setScope('completed')}
          >
            Chỉ đơn hoàn thành
          </button>
        </div>
      </div>

      {hub.revenueError ? <div role="alert"><p>{hub.revenueError}</p><button type="button" className="nx-button nx-button-soft" onClick={hub.retryRevenue}>Thử lại</button></div> : hub.revenueLoading ? (
        <p className="py-4 text-secondary" role="status">
          Đang tổng hợp doanh thu và lợi nhuận…
        </p>
      ) : (
        <>
          {/* 4 thẻ KPI tổng quan */}
          <div className="row g-3 mb-4">
            <div className="col-12 col-md-6 col-xl-3">
              <div className="p-3 rounded-3 border bg-white h-100">
                <div className="small text-secondary mb-1">Doanh thu nhận (không ship)</div>
                <div className="fs-4 fw-bold text-primary">
                  {formatSellerMoney(totals.netRevenue)}
                </div>
                <div className="small text-muted mt-1">{totals.orders} đơn hàng</div>
              </div>
            </div>
            <div className="col-12 col-md-6 col-xl-3">
              <div className="p-3 rounded-3 border bg-white h-100">
                <div className="small text-secondary mb-1">Tiền lời (Lợi nhuận)</div>
                <div
                  className={`fs-4 fw-bold ${totals.profit >= 0 ? 'text-success' : 'text-danger'}`}
                >
                  {formatSellerMoney(totals.profit)}
                </div>
                <div className="small text-muted mt-1">Biên lợi nhuận: {marginPercent}%</div>
              </div>
            </div>
            <div className="col-12 col-md-6 col-xl-3">
              <div className="p-3 rounded-3 border bg-white h-100">
                <div className="small text-secondary mb-1">Tổng tiền vốn (Giá gốc)</div>
                <div className="fs-4 fw-bold text-dark">{formatSellerMoney(totals.cost)}</div>
                <div className="small text-muted mt-1">Theo giá vốn nhập SKU</div>
              </div>
            </div>
            <div className="col-12 col-md-6 col-xl-3">
              <div className="p-3 rounded-3 border bg-white h-100">
                <div className="small text-secondary mb-1">Phí ship đã loại trừ</div>
                <div className="fs-4 fw-bold text-secondary">
                  {formatSellerMoney(totals.shippingFee)}
                </div>
                <div className="small text-muted mt-1">Không tính vào doanh thu Seller</div>
              </div>
            </div>
          </div>

          {/* Biểu đồ theo ngày / theo tháng */}
          <div className="p-3 p-md-4 rounded-3 border bg-white mb-4">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-3">
              <div>
                <h3 className="fs-6 fw-bold mb-1">
                  Biểu đồ doanh thu &amp; tiền lời{' '}
                  {granularity === 'day' ? '14 ngày gần nhất' : '12 tháng gần nhất'}
                </h3>
                <div className="d-flex flex-wrap align-items-center gap-3 small text-secondary">
                  <span className="d-inline-flex align-items-center gap-1">
                    <span
                      style={{
                        width: 10,
                        height: 10,
                        borderRadius: 2,
                        backgroundColor: '#315bf4',
                        display: 'inline-block',
                      }}
                    />
                    Doanh thu (không ship)
                  </span>
                  <span className="d-inline-flex align-items-center gap-1">
                    <span
                      style={{
                        width: 10,
                        height: 10,
                        borderRadius: 2,
                        backgroundColor: '#16a34a',
                        display: 'inline-block',
                      }}
                    />
                    Tiền lời
                  </span>
                </div>
              </div>

              <div className="btn-group btn-group-sm" role="group" aria-label="Chu kỳ biểu đồ">
                <button
                  type="button"
                  className={`btn ${granularity === 'day' ? 'btn-primary' : 'btn-outline-secondary'}`}
                  onClick={() => {
                    setGranularity('day');
                    setHoveredKey(null);
                  }}
                >
                  Theo ngày
                </button>
                <button
                  type="button"
                  className={`btn ${granularity === 'month' ? 'btn-primary' : 'btn-outline-secondary'}`}
                  onClick={() => {
                    setGranularity('month');
                    setHoveredKey(null);
                  }}
                >
                  Theo tháng
                </button>
              </div>
            </div>

            {activePoint && (
              <div className="px-3 py-2 rounded-2 bg-light border small mb-3 d-flex flex-wrap gap-3">
                <strong>
                  {granularity === 'day' ? `Ngày ${activePoint.label}` : `Tháng ${activePoint.label}`}
                </strong>
                <span>
                  Đơn: <strong>{activePoint.orders}</strong>
                </span>
                <span>
                  Doanh thu:{' '}
                  <strong className="text-primary">{formatSellerMoney(activePoint.revenue)}</strong>
                </span>
                <span>
                  Tiền vốn: <strong>{formatSellerMoney(activePoint.cost)}</strong>
                </span>
                <span>
                  Tiền lời:{' '}
                  <strong className={activePoint.profit >= 0 ? 'text-success' : 'text-danger'}>
                    {formatSellerMoney(activePoint.profit)}
                  </strong>
                </span>
              </div>
            )}

            <div style={{ width: '100%', overflowX: 'auto' }}>
              <svg
                viewBox={`0 0 ${chartWidth} ${chartHeight}`}
                style={{ width: '100%', minWidth: 540, height: 'auto', display: 'block' }}
                role="img"
                aria-label="Biểu đồ doanh thu và lợi nhuận"
              >
                {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                  const y = padTop + innerHeight * (1 - ratio);
                  const val = maxChartValue * ratio;
                  return (
                    <g key={ratio}>
                      <line
                        x1={padLeft}
                        x2={chartWidth - padRight}
                        y1={y}
                        y2={y}
                        stroke="#e2e8f0"
                        strokeDasharray={ratio === 0 ? undefined : '4 4'}
                      />
                      <text
                        x={padLeft - 8}
                        y={y + 4}
                        textAnchor="end"
                        fontSize="10"
                        fill="#64748b"
                      >
                        {formatCompactVnd(val)}
                      </text>
                    </g>
                  );
                })}

                {chartPoints.map((point, idx) => {
                  const centerX = padLeft + groupWidth * (idx + 0.5);
                  const revH = Math.max(0, (point.revenue / maxChartValue) * innerHeight);
                  const profH = Math.max(0, (Math.max(0, point.profit) / maxChartValue) * innerHeight);
                  const revY = padTop + innerHeight - revH;
                  const profY = padTop + innerHeight - profH;
                  const isHovered = activePoint?.key === point.key;
                  return (
                    <g
                      key={point.key}
                      onMouseEnter={() => setHoveredKey(point.key)}
                      style={{ cursor: 'pointer' }}
                    >
                      {isHovered && (
                        <rect
                          x={padLeft + groupWidth * idx + 2}
                          y={padTop}
                          width={Math.max(0, groupWidth - 4)}
                          height={innerHeight}
                          fill="#f1f5f9"
                          rx={4}
                        />
                      )}
                      <rect
                        x={centerX - barWidth - 1.5}
                        y={revY}
                        width={barWidth}
                        height={revH}
                        fill="#315bf4"
                        rx={3}
                      />
                      <rect
                        x={centerX + 1.5}
                        y={profY}
                        width={barWidth}
                        height={profH}
                        fill="#16a34a"
                        rx={3}
                      />
                      <text
                        x={centerX}
                        y={chartHeight - 10}
                        textAnchor="middle"
                        fontSize="10"
                        fill={isHovered ? '#0f172a' : '#64748b'}
                        fontWeight={isHovered ? 700 : 400}
                      >
                        {point.label}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>

          {/* Bảng chi tiết từng đơn */}
          <div className="nx-seller-inventory">
            <div className="nx-seller-table-wrap">
              <table className="nx-seller-table">
                <thead>
                  <tr>
                    <th>Mã đơn</th>
                    <th>Ngày đặt</th>
                    <th>Trạng thái</th>
                    <th>Tiền hàng</th>
                    <th>Giảm giá</th>
                    <th>Phí ship (trừ)</th>
                    <th>Doanh thu nhận</th>
                    <th>Tiền vốn</th>
                    <th>Tiền lời</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="nx-seller-empty">
                        Chưa có đơn hàng nào trong phạm vi lọc hiện tại.
                      </td>
                    </tr>
                  ) : (
                    rows.map((row) => {
                      const badge = ORDER_STATUS_BADGE[row.status] ?? {
                        label: row.status,
                        cls: 'bg-light text-dark',
                      };
                      return (
                        <tr key={row.id}>
                          <td>
                            <Link
                              className="fw-semibold text-decoration-none"
                              to={`/seller/orders/success?orderId=${encodeURIComponent(row.id)}`}
                            >
                              {row.orderNumber}
                            </Link>
                          </td>
                          <td>{new Date(row.createdAt).toLocaleString('vi-VN')}</td>
                          <td>
                            <span className={`badge ${badge.cls}`}>{badge.label}</span>
                          </td>
                          <td>{formatSellerMoney(row.subtotal)}</td>
                          <td>{formatSellerMoney(row.discount)}</td>
                          <td className="text-muted">−{formatSellerMoney(row.shippingFee)}</td>
                          <td className="fw-bold text-primary">
                            {formatSellerMoney(row.netRevenue)}
                          </td>
                          <td>{formatSellerMoney(row.cost)}</td>
                          <td
                            className={`fw-bold ${row.profit >= 0 ? 'text-success' : 'text-danger'}`}
                          >
                            {formatSellerMoney(row.profit)}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
