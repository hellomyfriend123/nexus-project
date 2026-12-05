import { useQuery } from '@tanstack/react-query';
import { listCatalogProducts } from '../../../services/api/catalog';
import { appQueryClient, appQueryKeys, queryStaleTime } from '../../../services/query';

const MAX_SIMILAR_PRODUCTS = 5;

export function useSimilarProducts(categoryId: string, currentProductId: string) {
  const request = {
    categoryId,
    status: 'ACTIVE',
    page: 0,
    // Allow one extra result because the current product may be on this page.
    size: MAX_SIMILAR_PRODUCTS + 1,
    sort: 'createdAt,desc',
  } as const;

  const { data } = useQuery({
    queryKey: appQueryKeys.public('catalog-products', request),
    queryFn: ({ signal }) => listCatalogProducts(request, signal),
    staleTime: queryStaleTime('catalog-products'),
  }, appQueryClient);

  return data?.content
    .filter(item => item.id !== currentProductId && item.status === 'ACTIVE' && item.categoryId === categoryId)
    .slice(0, MAX_SIMILAR_PRODUCTS) ?? [];
}
