import { Skeleton } from '../../../shared/components/Loading';

export default function SellerTableSkeleton({ label, columns, productColumn = false, imageSize = 52 }: {
  label: string;
  columns: string[];
  productColumn?: boolean;
  imageSize?: number;
}) {
  return <div className="nx-seller-inventory" aria-label={label} aria-busy="true">
    <div className="nx-seller-table-wrap">
      <table className="nx-seller-table">
        <thead><tr>{columns.map((column, index) => <th key={index}>{column}</th>)}</tr></thead>
        <tbody><SellerTableSkeletonRows columns={columns.length} productColumn={productColumn} imageSize={imageSize} /></tbody>
      </table>
    </div>
  </div>;
}

export function SellerTableSkeletonRows({ columns, productColumn = false, imageSize = 52 }: {
  columns: number;
  productColumn?: boolean;
  imageSize?: number;
}) {
  return <>{Array.from({ length: 5 }, (_, row) => (
    <tr key={row} aria-hidden="true">{Array.from({ length: columns }, (_, column) => (
      <td key={column}>
        {productColumn && column === 0 ? (
          <div className="nx-seller-product">
            <Skeleton width={imageSize} height={imageSize} radius={6} />
            <div className="u079-stack nx-seller-skeleton-product-copy">
              <Skeleton shape="line" width="82%" height={16} />
              <Skeleton shape="line" width="48%" height={12} />
            </div>
          </div>
        ) : <Skeleton shape="line" width="68%" height={14} delay={row * .06} />}
      </td>
    ))}</tr>
  ))}</>;
}

