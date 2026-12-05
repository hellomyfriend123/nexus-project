export interface ChartPoint { label: string; value: number }
export interface SellerChartData {
  period: string;
  sales: ChartPoint[];
  orderStatuses: ChartPoint[];
  products: ChartPoint[];
  auction: { label: string; bids: ChartPoint[] };
}
/** Deterministic design fixtures. Never merge these into live seller totals. */
export const sellerChartsMock: SellerChartData = {
  period: '16–22/11/2026 · UTC',
  sales: [1800000, 2400000, 1200000, 3200000, 2800000, 4100000, 3600000].map((value, i) => ({ label: `${16 + i}/11`, value })),
  orderStatuses: [ { label: 'Chờ xác nhận', value: 8 }, { label: 'Đã xác nhận', value: 12 }, { label: 'Đang giao', value: 6 }, { label: 'Hoàn tất', value: 24 }, { label: 'Đã hủy', value: 3 } ],
  products: [ { label: 'Bàn phím cơ', value: 18 }, { label: 'Tai nghe không dây', value: 14 }, { label: 'Chuột gaming', value: 11 }, { label: 'Webcam', value: 7 }, { label: 'Đế laptop', value: 5 } ],
  auction: { label: 'Bàn phím giới hạn · phiên minh họa', bids: [ { label: '10:00', value: 500000 }, { label: '10:05', value: 550000 }, { label: '10:10', value: 650000 }, { label: '10:15', value: 700000 }, { label: '10:20', value: 850000 } ] },
};

export type SalesRange = 7 | 30 | 90;
export interface SalesPeriod { period: string; points: ChartPoint[]; previousTotal: number; products: ChartPoint[] }
// Fixed dates and deterministic daily values keep previews reproducible.
const dailySales = Array.from({ length: 180 }, (_, i) => {
  const date = new Date(Date.UTC(2026, 10, 22 - 179 + i));
  return { label: String(date.getUTCDate()).padStart(2, '0') + '/' + String(date.getUTCMonth() + 1).padStart(2, '0'), value: (12 + (i * 7 % 23)) * 100000 };
});
export const sellerSalesPeriods: Record<SalesRange, SalesPeriod> = Object.fromEntries(([7, 30, 90] as const).map(days => {
  const points = dailySales.slice(-days);
  const products = sellerChartsMock.products.map((product, index) => ({ label: product.label, value: points.reduce((sum, _point, day) => sum + (day + index * 3) % (7 - index), 0) })).sort((a, b) => b.value - a.value);
  return [days, { products, period: `${points[0].label}–22/11/2026 · UTC`, points, previousTotal: dailySales.slice(-days * 2, -days).reduce((total, point) => total + point.value, 0) }];
})) as Record<SalesRange, SalesPeriod>;


