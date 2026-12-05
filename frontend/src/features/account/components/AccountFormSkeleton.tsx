import { Skeleton } from '../../../shared/components/Loading';

export default function AccountFormSkeleton({ fields, address = false }: { fields: number; address?: boolean }) {
  return <div className="nx-account__form" aria-hidden="true">{Array.from({ length: fields }, (_, index) => <div className="nx-account__field" key={index}>
    <Skeleton shape="line" width={`${30 + (index % 2) * 10}%`} height={15} delay={index * .05} />
    <Skeleton width="100%" height={address && index === fields - 1 ? 96 : 42} delay={index * .05 + .06} />
  </div>)}<div className="nx-account__actions"><Skeleton width={126} height={44} delay={.25} /></div></div>;
}
