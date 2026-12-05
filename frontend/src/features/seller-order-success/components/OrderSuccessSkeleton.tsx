import { Skeleton } from '../../../shared/components/Loading';

export default function OrderSuccessSkeleton() {
  return <div className="nx-success-skeleton" role="status" aria-label="Đang tải đơn hàng" aria-busy="true"><Skeleton shape="line" width="42%" height={30} /><div><Skeleton shape="line" width="32%" height={18} /><Skeleton shape="line" width="84%" height={14} delay={0.1} /><Skeleton shape="line" width="66%" height={14} delay={0.16} /><Skeleton shape="line" width="74%" height={14} delay={0.28} /></div><div><Skeleton shape="line" width="28%" height={18} /><Skeleton shape="line" width="78%" height={14} delay={0.32} /><Skeleton shape="line" width="54%" height={14} delay={0.42} /></div></div>;
}
