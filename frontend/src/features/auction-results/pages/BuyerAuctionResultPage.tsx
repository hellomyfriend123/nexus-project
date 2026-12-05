import { useParams } from 'react-router-dom';
import type { Outcome } from '../types/auctionResult';
import { useAuctionResult } from '../hooks/useAuctionResult';
import WinnerHero from '../components/WinnerHero';
import LoserHero from '../components/LoserHero';
import ResultCard from '../components/ResultCard';
import BidHistory from '../components/BidHistory';
import ResultAvailability from '../components/ResultAvailability';
import { LoadingRegion, Skeleton } from '../../../shared/components/Loading';
import '../styles/auction-results.css';

function AuctionResultSkeleton() {
  return <main className="ar-page ar-compact nx-container">
    <section className="ar-result-hero u079-stack"><Skeleton shape="line" width="32%" height={14} /><Skeleton shape="line" width="74%" height={34} delay={.08} /><Skeleton shape="line" width="56%" height={18} delay={.14} /><div className="ar-result-stats">{[0, 1, 2].map(index => <div className="u079-stack" key={index}><Skeleton shape="line" width="72%" height={13} /><Skeleton shape="line" width="84%" height={28} delay={index * .06} /></div>)}</div><Skeleton width={180} height={42} delay={.24} /></section>
    <div className="ar-result-content"><section className="ar-panel ar-product-card"><div className="ar-product-photo"><Skeleton className="ar-skeleton-photo" radius={8} /></div><div className="ar-product-info u079-stack"><Skeleton shape="line" width="42%" height={14} /><Skeleton shape="line" width="75%" height={26} delay={.08} /><Skeleton shape="line" width="40%" height={16} delay={.14} /></div></section>
      <section className="ar-panel ar-history u079-stack">
        <Skeleton shape="line" width="36%" height={22} />
        <Skeleton shape="line" width="52%" height={15} />
        <div className="ar-table-wrap"><table aria-hidden="true"><tbody>
          {[0, 1, 2, 3].map(row => <tr key={row}>
            {[80, 65, 76, 55].map(width => <td key={width}><Skeleton shape="line" width={`${width}%`} height={16} delay={row * .05} /></td>)}
          </tr>)}
        </tbody></table></div>
      </section></div>
  </main>;
}

export default function BuyerAuctionResultPage({ outcome }: { outcome: Outcome }) {
  const { auctionId = '' } = useParams();
  const state = useAuctionResult(auctionId, outcome);
  const result = state.result;
  const loadingState = state.error && !result ? 'error' : state.loading ? 'initial-loading' : result ? 'ready' : 'empty';
  return <LoadingRegion className="ar-auction-result-region" label="Đang tải kết quả đấu giá" state={loadingState} skeleton={<AuctionResultSkeleton />} retry={state.error ? state.retry : undefined}>
    {!result ? <ResultAvailability error={state.error} /> : <>
    {state.error && <p className="nx-container" role="status">Đang hiển thị kết quả đã tải trước đó. Không thể cập nhật: {state.error} <button type="button" onClick={state.retry}>Thử lại</button></p>}
    <main className={'ar-page ar-compact nx-container ar-outcome-' + outcome}>
    {outcome === 'winner' ? <WinnerHero summary={result.summary} settlement={result.settlement} /> : <LoserHero summary={result.summary} />}
    <div className="ar-result-content"><ResultCard product={result.product} summary={result.summary} outcome={outcome} /><BidHistory bids={result.bids} /></div>
    </main></>}
  </LoadingRegion>;
}

