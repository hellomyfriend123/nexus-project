import { Skeleton } from '../../../shared/components/Loading';

const columns = ['Sản phẩm / SKU', 'Giá niêm yết', 'Tồn khả dụng', 'Trạng thái sản phẩm', 'Thao tác'];

export default function InventoryLoadingSkeleton({ lowOnly = false, tableOnly = false }: { lowOnly?: boolean; tableOnly?: boolean }) {
  return <div className="nx-stock-loading" aria-hidden="true">
    {lowOnly && <div className="nx-stock-loading-note"><Skeleton shape="line" width="76%" height={16} /></div>}
    {!tableOnly && <div className="nx-stock-filters">
      <div className="nx-stock-tabs"><Skeleton width={88} height={38} radius={8} /><Skeleton width={105} height={38} radius={8} delay={0.06} /><Skeleton width={98} height={38} radius={8} delay={0.1} /></div>
      <div className="nx-stock-filter-row"><Skeleton className="nx-stock-search" height={44} radius={8} /><Skeleton height={44} radius={8} delay={0.16} /><Skeleton height={44} radius={8} delay={0.28} /></div>
    </div>}
    <div className="nx-stock-table-card">
      <div className="nx-stock-table-scroll"><table className="nx-stock-table"><thead><tr>{columns.map(column => <th key={column}>{column}</th>)}</tr></thead><tbody>{Array.from({ length: 5 }, (_, row) => <tr key={row}><td><div className="nx-stock-product nx-stock-skeleton-product"><Skeleton shape="rectangle" width={60} height={60} radius={6} delay={Math.min(row * 0.06, 0.54)} /><span className="u079-stack"><Skeleton shape="line" width="72%" height={15} /><Skeleton shape="line" width="42%" height={12} delay={0.1} /></span></div></td>{columns.slice(1).map(column => <td key={column}><Skeleton shape="line" width="64%" height={14} delay={0.16} /></td>)}</tr>)}</tbody></table></div>
      <div className="nx-stock-pagination"><div><Skeleton shape="line" width={136} height={16} /><Skeleton shape="line" width={96} height={16} delay={0.1} /></div><div><Skeleton width={72} height={34} radius={6} delay={0.16} /><Skeleton width={72} height={34} radius={6} delay={0.28} /></div></div>
    </div>
  </div>;
}
