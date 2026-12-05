import { useEffect, useMemo, useState } from 'react';
import { appQueryClient, appQueryKeys, fetchAppQuery } from '../../../services/query';
import { flattenCategories, getCatalogCategories, type CatalogCategory } from '../../../services/api/catalog';
import { apiErrorMessage } from '../../../services/api/client';

export function useCategoryResource() {
  const queryKey = useMemo(() => appQueryKeys.public('categories', {}), []);
  const cached = appQueryClient.getQueryData<CatalogCategory[]>(queryKey);
  const [categories, setCategories] = useState<CatalogCategory[]>(() => cached ? flattenCategories(cached) : []);
  const [loading, setLoading] = useState(() => !cached);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let active = true;
    const existing = appQueryClient.getQueryData<CatalogCategory[]>(queryKey);
    if (existing) setCategories(flattenCategories(existing));
    setLoading(!existing);
    setRefreshing(Boolean(existing));
    setError('');
    fetchAppQuery('categories', {}, ({ signal }) => getCatalogCategories(signal), { staleTime: 300_000 })
      .then(tree => { if (active) setCategories(flattenCategories(tree)); })
      .catch(reason => {
        if (!active) return;
        const message = apiErrorMessage(reason);
        setError(message);
      })
      .finally(() => { if (active) { setLoading(false); setRefreshing(false); } });
    return () => { active = false; };
  }, [revision]);

  return { categories, loading, refreshing, error, retry: () => setRevision(value => value + 1) };
}

/** Compatibility helper for consumers that only need the category list. */
export function useCategories() {
  return useCategoryResource().categories;
}
