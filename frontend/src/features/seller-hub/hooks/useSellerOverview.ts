import { useQuery } from '@tanstack/react-query';
import { appQueryClient, privateQueryKey } from '../../../services/query';
import { getSession } from '../../../services/auth/session';
import { loadSellerInventory, loadSellerOrders, loadSellerAuctions, messageOf } from '../../../services/api/seller';

export function useOverviewResource<T>(resource: string, load: (signal: AbortSignal) => Promise<T>, enabled = true) {
  const query = useQuery({ queryKey: privateQueryKey(resource), queryFn: ({ signal }) => load(signal), enabled: enabled && Boolean(getSession()), staleTime: resource === 'seller-categories' ? 300_000 : 30_000 }, appQueryClient);
  return { data: query.data, loading: query.isPending && query.isFetching, fetching: query.isFetching, error: query.isError, errorMessage: query.error ? messageOf(query.error) : '',
    updatedAt: query.dataUpdatedAt ? new Date(query.dataUpdatedAt) : undefined,
    retry: () => { void query.refetch(); } };
}
const auctions = (signal: AbortSignal) => {
  const id = getSession()?.userId;
  return id ? loadSellerAuctions(id, signal) : Promise.reject(new Error('No session'));
};
export function useSellerOverview() {
  const orders = useOverviewResource('seller-orders', loadSellerOrders);
  const inventory = useOverviewResource('seller-inventory', loadSellerInventory);
  const auction = useOverviewResource('seller-auctions', auctions);
  return { orders, inventory, auction };
}
