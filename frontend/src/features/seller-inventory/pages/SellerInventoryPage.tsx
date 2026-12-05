import { lazy, Suspense, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import InventoryOverview from '../components/InventoryOverview';
import InventoryFilters from '../components/InventoryFilters';
import InventoryTable from '../components/InventoryTable';
import { useInventory } from '../hooks/useInventory';
import { PendingIndicator } from '../../../shared/components/Loading';
import '../styles/inventory.css';

const InventoryEditor = lazy(() => import('../components/InventoryEditor'));
const CreateAuctionDialog = lazy(() => import('../../seller-auction/components/CreateAuctionDialog'));
const CreateListingDialog = lazy(() => import('../../seller-listing/components/CreateListingDialog'));

export interface SellerInventoryPageProps {
  /**
   * When true the page renders only the list and delegates "Thêm sản phẩm" to onAddProduct.
   * The legacy /seller/products/new route uses this so it can own a single dialog instance
   * instead of nesting a second one inside this page's own.
   */
  controlled?: boolean;
  onAddProduct?: () => void;
}

export default function SellerInventoryPage({ controlled = false, onAddProduct }: SellerInventoryPageProps) {
  const hub=useInventory();const location=useLocation();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const auctionProductId = params.get('newAuction');
  // Opened in place so the list keeps its filters and page.
  const [adding,setAdding]=useState(false);
  const [published,setPublished]=useState(Boolean(location.state?.listingPublished));
  return <main className="nx-stock-page"><div className="nx-container"><InventoryOverview onAddProduct={controlled ? onAddProduct : () => setAdding(true)} />{published&&<p role="status" className="nx-seller-success">Sản phẩm đã được lưu.</p>}
    {hub.lowOnly && <p role="status">Đang lọc: tồn kho từ 1 đến 5. <button type="button" className="nx-seller-text-button" onClick={hub.clearLowStock}>Xóa bộ lọc tồn thấp</button></p>}
    <InventoryFilters hub={hub} />
    {hub.error && <div role="alert" className="nx-seller-alert"><p>{hub.error}</p><button type="button" onClick={hub.retry}>Thử lại</button></div>}
    <InventoryTable hub={hub} />
    {auctionProductId && <Suspense fallback={<PendingIndicator label="Đang mở tạo phiên đấu giá…" />}><CreateAuctionDialog key={auctionProductId} open productId={auctionProductId} skuId={params.get('newAuctionSku')}
      onClose={() => { const next = new URLSearchParams(params); next.delete('newAuction'); next.delete('newAuctionSku'); setParams(next, { replace: true }); }}
      onCreated={auction => {
        const background = new URLSearchParams(params); background.delete('newAuction'); background.delete('newAuctionSku');
        const backgroundUrl = location.pathname + (background.size ? '?' + background : '');
        navigate(backgroundUrl, { replace: true, preventScrollReset: true });
        navigate('/seller-hub?tab=auctions&auctionId=' + encodeURIComponent(auction.id), {
          state: { sellerDetailBackground: backgroundUrl },
        });
      }}
    /></Suspense>}
    {hub.editingProduct && <Suspense fallback={<PendingIndicator label="Đang mở chỉnh sửa sản phẩm…" />}><CreateListingDialog key={hub.editingProduct.productId + ':' + (hub.editingProduct.skuId ?? '') + ':' + Boolean(hub.editingProduct.deleteVariant)} open productId={hub.editingProduct.productId} selectedSkuId={hub.editingProduct.skuId} deleteVariantOnOpen={hub.editingProduct.deleteVariant} onVariantDeleted={hub.retry} onClose={hub.closeProductEditor} onSaved={() => { hub.closeProductEditor(); hub.retry(); }} /></Suspense>}
    {hub.editor && <Suspense fallback={<PendingIndicator label="Đang mở chỉnh sửa…" />}><InventoryEditor hub={hub} /></Suspense>}
    {!controlled && adding && <Suspense fallback={<PendingIndicator label="Đang mở thêm sản phẩm…" />}><CreateListingDialog open={adding} onClose={()=>setAdding(false)} onSaved={()=>{setAdding(false);setPublished(true);hub.retry();}} /></Suspense>}</div></main>;
}

