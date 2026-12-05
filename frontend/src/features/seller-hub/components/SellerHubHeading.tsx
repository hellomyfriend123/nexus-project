import type { SellerTabId } from '../types/sellerHub';

const sectionCopy: Record<SellerTabId, { title: string; description: string }> = {
  products: { title: 'Tổng quan', description: 'Nắm bắt hoạt động cửa hàng và bắt đầu công việc hôm nay.' },
  orders: { title: 'Đơn bán', description: 'Xác nhận, đóng gói và theo dõi đơn hàng của người mua.' },
  auctions: { title: 'Phiên đấu giá', description: 'Theo dõi giá, lượt trả giá và kết quả các phiên của bạn.' },
  revenue: { title: 'Doanh thu', description: 'Theo dõi doanh thu, giá vốn và lợi nhuận từ đơn hàng.' },
  reports: { title: 'Hiệu quả bán hàng', description: 'Khám phá báo cáo bán hàng theo từng khoảng thời gian.' },
};

/**
 * Page heading for the seller workspace.
 *
 * The tab strip this component used to render was removed: the account sidebar is now the only
 * navigation between these sections, so keeping a second control with the same purpose would
 * contradict the account-workspace spec. The heading still reflects the active section.
 */
export default function SellerHubHeading({ activeTab }: { activeTab: SellerTabId }) {
  const copy = sectionCopy[activeTab] ?? sectionCopy.products;
  return <header className="nx-seller-heading"><div className="nx-seller-heading-copy"><span className="nx-seller-eyebrow">Kênh người bán</span><h1>{copy.title}</h1><p>{copy.description}</p></div></header>;
}

