import { useState, useId, type ReactNode } from 'react';
import type { SalesPeriod, SalesRange, ChartPoint, SellerChartData } from '../services/sellerCharts.mock';
import '../styles/seller-charts.css';

const number = (value: number) => value.toLocaleString('vi-VN');
const money = (value: number) => `${number(value)} ₫`;
function ChartCard({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  const id = useId();
  return <section className="nx-seller-chart nx-seller-card" aria-labelledby={id}><h3 id={id}>{title}</h3><p>{description}</p>{children}</section>;
}
/** Equal-interval series; bid fixtures use five-minute buckets. Values remain available as a table. */
export function SellerLineChart({ points, label, step = false }: { points: ChartPoint[]; label: string; step?: boolean }) {
  if (!points.length) return <p role="status">Chưa có dữ liệu trong khoảng thời gian này.</p>;
  const max = Math.max(1, ...points.map(p => p.value));
  const x = (i: number) => 75 + i * 465 / Math.max(1, points.length - 1);
  const y = (value: number) => 180 - value / max * 145;
  const path = points.map((p, i) => i === 0 ? `M ${x(i)} ${y(p.value)}` : step ? `H ${x(i)} V ${y(p.value)}` : `L ${x(i)} ${y(p.value)}`).join(' ');
  return <><svg viewBox="0 0 570 220" role="img" aria-label={label} className="nx-seller-chart-svg">
    {[0, .5, 1].map(ratio => <g key={ratio}><line x1="75" x2="540" y1={y(max * ratio)} y2={y(max * ratio)} stroke="#e1e5eb"/><text x="66" y={y(max * ratio) + 4} textAnchor="end">{number(Math.round(max * ratio / 1000))}k ₫</text></g>)}
    <path d={path} fill="none" stroke="#3659b8" strokeWidth="3"/>
    {points.map((p, i) => <g key={`${p.label}-${i}`}><circle cx={x(i)} cy={y(p.value)} r="4" fill="#3659b8"><title>{`${p.label}: ${money(p.value)}`}</title></circle><text x={x(i)} y="207" textAnchor="middle">{p.label}</text></g>)}
  </svg><details><summary>Xem bảng dữ liệu</summary><table><caption>{label}</caption><thead><tr><th scope="col">Thời gian</th><th scope="col">Giá trị</th></tr></thead><tbody>{points.map((p, i) => <tr key={i}><th scope="row">{p.label}</th><td>{money(p.value)}</td></tr>)}</tbody></table></details></>;
}
export function SellerBarChart({ points, unit }: { points: ChartPoint[]; unit: string }) {
  const max = Math.max(1, ...points.map(p => p.value));
  return points.length ? <ul className="nx-seller-chart-bars">{points.map((p, i) => <li key={`${p.label}-${i}`}><div><span>{p.label}</span><strong>{number(p.value)} {unit}</strong></div><div className="nx-seller-chart-track" aria-hidden="true"><span style={{ width: `${p.value / max * 100}%` }}/></div></li>)}</ul> : <p role="status">Chưa có dữ liệu trong khoảng thời gian này.</p>;
}
export function SalesColumns({ points }: { points: ChartPoint[] }) {
  if (!points.length) return <p role="status">Chưa có dữ liệu.</p>;
  const max = Math.max(1, ...points.map(p => p.value));
  const width = 480 / points.length;
  return <><svg className="nx-seller-chart-svg" viewBox="0 0 580 250" role="img" aria-label="Giá trị đơn hoàn tất mỗi ngày, đơn vị triệu đồng">
    {[0, .5, 1].map(ratio => <g key={ratio}><line x1="65" x2="550" y1={210 - ratio * 175} y2={210 - ratio * 175} stroke="#e1e5eb"/><text x="55" y={214 - ratio * 175} textAnchor="end">{number(max * ratio / 1000000)}tr</text></g>)}
    {points.map((p, i) => <g key={i}><rect x={68 + i * width} y={210 - p.value / max * 175} width={Math.max(1, width * .65)} height={p.value / max * 175} rx="1" fill="#527ec5"><title>{`${p.label}: ${money(p.value)}`}</title></rect>{(i === 0 || i === points.length - 1 || i % Math.ceil(points.length / 5) === 0) && <text x={68 + i * width + width / 2} y="235" textAnchor="middle">{p.label}</text>}</g>)}
  </svg><details><summary>Xem số liệu từng ngày</summary><div className="nx-sales-data"><table><caption>Giá trị đơn hoàn tất · VND</caption><thead><tr><th scope="col">Ngày (UTC)</th><th scope="col">Giá trị</th></tr></thead><tbody>{points.map((p, i) => <tr key={i}><th scope="row">{p.label}</th><td>{money(p.value)}</td></tr>)}</tbody></table></div></details></>;
}
export default function SellerCharts({ data, demo = false, periods }: { data: SellerChartData; demo?: boolean; periods?: Record<SalesRange, SalesPeriod> }) {
  const [range, setRange] = useState<SalesRange>(30);
  const selected = periods?.[range];
  const points = selected?.points ?? data.sales;
  const total = points.reduce((sum, point) => sum + point.value, 0);
  const change = selected && selected.previousTotal > 0 ? (total - selected.previousTotal) / selected.previousTotal * 100 : null;
  return <section className="nx-seller-charts" aria-label="Hiệu quả bán hàng">{demo && <aside className="sd-demo-notice"><strong>Bản xem trước báo cáo</strong><p>Toàn bộ số liệu bên dưới là dữ liệu minh họa. Chọn kỳ để xem đồng thời giá trị bán hàng và sản phẩm bán chạy.</p></aside>}
    <div className="nx-seller-performance-row">
      <ChartCard title="Hiệu quả bán hàng" description="Giá trị đơn hoàn tất; không phải tiền thực thu.">
        {demo && <span className="nx-seller-chart-demo">Dữ liệu minh họa</span>}
        {periods && <div className="nx-sales-ranges" role="group" aria-label="Khoảng thời gian báo cáo">{([7, 30, 90] as const).map(days => <button type="button" aria-pressed={range === days} key={days} onClick={() => setRange(days)}>{days} ngày</button>)}</div>}
        <div className="nx-sales-total" aria-live="polite"><strong>{money(total)}</strong><span>{selected?.period ?? data.period}</span>{selected && <small className={change === null ? '' : change >= 0 ? 'is-positive' : 'is-negative'}>{change === null ? 'Chưa có kỳ trước để so sánh' : `${change >= 0 ? '+' : ''}${change.toFixed(1)}% so với ${range} ngày trước`}</small>}</div>
        <SalesColumns points={points}/>
      </ChartCard>

    </div>
    <div className="nx-seller-chart-grid">
      <ChartCard title="Sản phẩm bán chạy" description={`Số lượng trong đơn hoàn tất · ${selected?.period ?? data.period}`}>
        {demo && <span className="nx-seller-chart-demo">Dữ liệu minh họa</span>}
        <SellerBarChart points={selected?.products ?? data.products} unit="sản phẩm"/>
      </ChartCard>

    </div>
  </section>;
}


