import { useSearchParams } from 'react-router-dom';
import { LoadingRegion, Skeleton } from '../../../shared/components/Loading';
import '../styles/product-detail-layout.css';
import '../styles/product-purchase-panel.css';

export default function ProductDetailSkeleton({ auction }: { auction: boolean }) {
 return (
  <main className={'nx-container nx-detail-page nx-detail-placeholder' + (!auction ? ' nx-detail-page--direct' : '')}>
   <div className="nx-detail-grid">
    <div className="nx-gallery">
     <div className="nx-gallery-main">
      <div className="nx-gallery-frame"><Skeleton aspectRatio={1} radius={6} /></div>
     </div>
    </div>
    <div className="nx-detail-offer">
     <div className="nx-product-summary nx-detail-skeleton-stack">
      <Skeleton width={auction ? 64 : 88} height={25} radius={20} />
      <Skeleton shape="line" width="26%" height={14} />
      <div className="nx-product-heading">
       <Skeleton shape="line" width="85%" height={30} />
       <Skeleton className="nx-detail-skeleton-share" height={36} radius={8} />
      </div>
     </div>
     <div className="nx-purchase">
      <div className="nx-detail-price">
       <Skeleton shape="line" width={auction ? 128 : 52} height={14} />
       <Skeleton shape="line" width="38%" height={34} />
       <Skeleton shape="line" width="56%" height={14} />
       {auction && <Skeleton shape="line" width="32%" height={16} />}
      </div>
      {auction ? (
       <>
        <div className="nx-auction-clock">
         <Skeleton shape="line" width="65%" height={16} />
         <Skeleton shape="line" width={80} height={14} />
         <Skeleton className="nx-detail-skeleton-clock-time" width={100} height={12} shape="line" />
         <Skeleton className="nx-detail-skeleton-clock-time" width="45%" height={26} radius={6} />
        </div>
        <div className="nx-detail-skeleton-stack">
         <Skeleton shape="line" width={104} height={14} />
         <Skeleton height={48} radius={8} />
        </div>
        <div className="nx-bid-increments">
         {[1, 2, 3].map(key => <Skeleton key={key} height={38} radius={8} />)}
        </div>
        <Skeleton height={48} radius={9} />
       </>
      ) : (
       <div className="nx-direct-purchase">
        <div className="nx-purchase-options nx-detail-skeleton-stack"><Skeleton shape="line" width={108} height={14} /><Skeleton height={42} radius={8} /></div>
        <div className="nx-purchase-action-row">
        <div className="nx-purchase-quantity">
         <Skeleton shape="line" width={54} height={14} />
         <Skeleton width={112} height={44} radius={8} />
        </div>
        <Skeleton className="nx-purchase-button" width="auto" height={44} radius={9} />
        </div>
        <Skeleton shape="line" width="65%" height={12} />
       </div>
      )}
     </div>
    </div>
   </div>
   <div className="nx-product-information">
    <div className="nx-product-information__nav nx-detail-skeleton-tabs">
     <Skeleton shape="line" width={44} height={14} />
     <Skeleton shape="line" width={56} height={14} />
     {auction && <Skeleton shape="line" width={96} height={14} />}
    </div>
    <div className="nx-panel"><Skeleton shape="line" width="38%" height={16} /></div>
   </div>
  </main>
 );
}

export function ProductDetailRouteFallback() {
 const [params] = useSearchParams();
 return (
  <LoadingRegion state="initial-loading" label="Đang mở sản phẩm"
   skeleton={<ProductDetailSkeleton auction={Boolean(params.get('auctionId'))} />}>
   {null}
  </LoadingRegion>
 );
}
