import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { loadSellerInventory, messageOf, sellerApi } from '../../../services/api/seller';
import type { InventoryProduct } from '../types/inventory';
import { notify } from '../../../shared/components/Toast';
import { fetchAppQuery, invalidatePrivate, invalidatePublic, appQueryClient, privateQueryKey, sessionCacheScope } from '../../../services/query';
type Editor = { row: InventoryProduct; operation: string; quantity: string };
type InventorySnapshot = Awaited<ReturnType<typeof loadSellerInventory>>;
function mapInventoryRows(data: InventorySnapshot): InventoryProduct[] {
  return data.inventories.map(row => {
    const product = data.products.get(row.productId)!;
    const sku = data.skus.get(row.skuId);
    return { skuId: row.skuId, skuName: sku?.name ?? row.skuName ?? '', costPrice: sku?.costPrice, basePrice: product.basePrice, id: row.id, productId: product.id, description: product.description ?? '', images: product.images, primaryImageUrl: product.primaryImageUrl, name: product.name, sku: row.skuCode, category: product.categoryName, categoryId: product.categoryId, image: product.primaryImageUrl ?? product.images[0] ?? '', condition: '', conditionId: '', photoLabel: '', price: Number(sku?.price ?? product.basePrice), priceNote: product.status, stock: String(row.availableQuantity), sold: '', views: '', engagement: '', status: row.availableQuantity === 0 ? 'out' : 'listed', productSellingEnabled: product.sellingEnabled !== false, sellingEnabled: sku?.sellingEnabled !== false, visible: product.status === 'ACTIVE' && product.sellingEnabled !== false && sku?.sellingEnabled !== false };
  });
}
export function useInventory() {
  const navigate = useNavigate(); const [params, setParams] = useSearchParams();
  const initialCached = appQueryClient.getQueryData<InventorySnapshot>(privateQueryKey('seller-inventory'));
  const [products, setProducts] = useState<InventoryProduct[]>(() => initialCached ? mapInventoryRows(initialCached) : []);
  const productsRef = useRef(products);
  productsRef.current = products;
  const [loading, setLoading] = useState(() => !initialCached);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const [busy, setBusy] = useState(false);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [editingProduct, setEditingProduct] = useState<{ productId: string; skuId?: string; deleteVariant?: boolean } | null>(null);
  const [editorError, setEditorError] = useState('');
  const sellingLocks = useRef(new Set<string>());
  const [sellingPending, setSellingPending] = useState<Set<string>>(new Set());
  const [sellingErrors, setSellingErrors] = useState<Record<string, string>>({});
  async function toggleSelling(skuId: string, enabled: boolean) {
    if (sellingLocks.current.has(skuId)) return;
    const scope = sessionCacheScope(); sellingLocks.current.add(skuId); setSellingPending(new Set(sellingLocks.current));
    setSellingErrors(previous => ({ ...previous, [skuId]: '' }));
    try {
      const sku = await sellerApi.updateSkuSelling(skuId, enabled);
      if (scope !== sessionCacheScope()) return;
      setProducts(previous => previous.map(row => row.skuId === skuId ? { ...row, sellingEnabled: sku.sellingEnabled !== false, visible: row.priceNote === 'ACTIVE' && row.productSellingEnabled !== false && sku.sellingEnabled !== false } : row));
      appQueryClient.setQueryData<InventorySnapshot>(privateQueryKey('seller-inventory'), previous => {
        if (!previous) return previous;
        const skus = new Map(previous.skus); skus.set(skuId, sku);
        return { ...previous, skus };
      });
      void invalidatePrivate('seller-inventory'); void invalidatePublic();
    } catch (error) { if (scope === sessionCacheScope()) setSellingErrors(previous => ({ ...previous, [skuId]: messageOf(error) })); }
    finally { sellingLocks.current.delete(skuId); if (scope === sessionCacheScope()) setSellingPending(new Set(sellingLocks.current)); }
  }
  const lock = useRef(false);
  useEffect(() => {
    const controller = new AbortController();
    const scope = sessionCacheScope();
    const scopeSignature = JSON.stringify(scope);
    const current = () => !controller.signal.aborted && scopeSignature === JSON.stringify(sessionCacheScope());
    const existing = appQueryClient.getQueryData<InventorySnapshot>(privateQueryKey('seller-inventory'));
    if (existing) {
      const mapped = mapInventoryRows(existing);
      productsRef.current = mapped;
      setProducts(mapped);
    }
    const hasExisting = Boolean(existing || productsRef.current.length > 0);
    setLoading(!hasExisting); setRefreshing(hasExisting); setError('');
    fetchAppQuery('seller-inventory', undefined, ({ signal }) => loadSellerInventory(signal ?? controller.signal), { private: true, staleTime: reload ? 0 : 30_000 }).then(data => {
      if (!current()) return;
      setProducts(mapInventoryRows(data));
    }).catch(error => { if (current()) setError(messageOf(error)); }).finally(() => { if (current()) { setLoading(false); setRefreshing(false); } });
    return () => controller.abort();
  }, [reload]);
  const tab = ['listed', 'low', 'out'].includes(params.get('stock') ?? '') ? params.get('stock')! : 'all';
  const query = params.get('q') ?? '';
  const lowOnly = tab === 'low';
  const productStatus = ['ACTIVE', 'PAUSED', 'DRAFT', 'INACTIVE'].includes(params.get('productStatus') ?? '') ? params.get('productStatus')! : 'all';
  const category = params.get('categoryId') || 'all';
  const sort = ['price-asc', 'price-desc', 'stock'].includes(params.get('sort') ?? '') ? params.get('sort')! : 'name';
  const pageSize = ['10', '25', '50'].includes(params.get('pageSize') ?? '') ? params.get('pageSize')! : '10';
  const requestedPage = Number(params.get('page') ?? 1);
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  function setFilter(key: string, value: string, defaultValue = 'all') {
    setParams(current => {
      const next = new URLSearchParams(current);
      if (!value || value === defaultValue) next.delete(key);
      else next.set(key, value);
      next.delete('page');
      return next;
    }, { replace: true });
  }
  const setTab = (value: string) => setFilter('stock', value);
  const setQuery = (value: string) => setFilter('q', value, '');
  const clearLowStock = () => setTab('all');
  const setProductStatus = (value: string) => setFilter('productStatus', value);
  const setCategory = (value: string) => setFilter('categoryId', value);
  const setSort = (value: string) => setFilter('sort', value, 'name');
  const setPageSize = (value: string) => setFilter('pageSize', value, '10');
  const setPage = (value: number) => setParams(current => {
    const next = new URLSearchParams(current);
    if (value <= 1) next.delete('page');
    else next.set('page', String(value));
    return next;
  }, { replace: true });
  const filteredRows = useMemo(() => {
    const search = query.trim().normalize('NFC').toLocaleLowerCase('vi');
    const rows = products.filter(row => (tab === 'all' || (tab === 'low' ? Number(row.stock) > 0 && Number(row.stock) <= 5 : row.status === tab)) && (productStatus === 'all' || (productStatus === 'PAUSED' ? row.priceNote === 'ACTIVE' && (row.productSellingEnabled === false || row.sellingEnabled === false) : productStatus === 'ACTIVE' ? row.visible : row.priceNote === productStatus)) && (category === 'all' || row.categoryId === category) && (row.name + ' ' + row.sku + ' ' + (row.skuName ?? '')).normalize('NFC').toLocaleLowerCase('vi').includes(search));
    if (sort === 'price-desc') rows.sort((a, b) => b.price - a.price);
    else if (sort === 'price-asc') rows.sort((a, b) => a.price - b.price);
    else if (sort === 'stock') rows.sort((a, b) => Number(a.stock) - Number(b.stock));
    else rows.sort((a, b) => a.name.localeCompare(b.name, 'vi'));
    return rows;
  }, [products, tab, query, category, sort, productStatus]);
  const totalRows = filteredRows.length;
  const totalPages = Math.max(1, Math.ceil(totalRows / Number(pageSize)));
  const currentPage = Math.min(page, totalPages);
  async function action(label: string, id?: string) {
    const scope = sessionCacheScope();
    if (label === 'Đăng bán sản phẩm mới') { navigate('/seller/products/new'); return; }
    const row = products.find(item => item.id === id);
    if (!row?.productId || lock.current) return;
    if (label === 'Xem sản phẩm') { navigate('/products/' + row.productId); return; }
    if (label === 'Mở đấu giá') {
      setParams(current => { const next = new URLSearchParams(current); next.set('newAuction', row.productId!); if (row.skuId) next.set('newAuctionSku', row.skuId); return next; });
      return;
    }
    if (label === 'Chỉnh sửa') { setEditingProduct({ productId: row.productId, skuId: row.skuId }); return; }
    if (label === 'Điều chỉnh tồn kho') {
      setEditorError(''); setEditor({ row, operation: 'INCREASE', quantity: '' }); return;
    }
    if (label === 'Xóa phân loại') { setEditingProduct({ productId: row.productId, skuId: row.skuId, deleteVariant: true }); return; }
  }
  async function saveEditor() {
    if (!editor || lock.current) return;
    const scope = sessionCacheScope();
    const quantity = Number(editor.quantity);
    if (!editor.quantity.trim() || !Number.isSafeInteger(quantity) || quantity < 0 || quantity > 2147483647 || (editor.operation !== 'SET_AVAILABLE' && quantity === 0)) { setEditorError('Số lượng phải là số nguyên không vượt quá 2.147.483.647. Chỉ đặt tồn kho mới được dùng số 0.'); return; }
    lock.current = true; setBusy(true); setEditorError('');
    try {
      const inventory = await sellerApi.updateInventory(editor.row.id, editor.operation, quantity);
      if (scope !== sessionCacheScope()) return;
      setProducts(old => old.map(row => row.id === inventory.id ? { ...row, stock: String(inventory.availableQuantity), status: inventory.availableQuantity === 0 ? 'out' : 'listed' } : row));
      void invalidatePrivate('seller-inventory'); void invalidatePublic();
      setEditor(null); notify.success('Đã cập nhật tồn kho.');
    } catch (error) { if (scope === sessionCacheScope()) setEditorError(messageOf(error)); }
    finally { lock.current = false; setBusy(false); }
  }
  return { sellingPending, sellingErrors, toggleSelling, editingProduct, closeProductEditor: () => setEditingProduct(null), lowOnly, clearLowStock, products, loading, refreshing, error, busy, editor, setEditor, editorError, saveEditor, closeEditor: () => { if (!lock.current) setEditor(null); }, retry: () => setReload(value => value + 1), tab, setTab, productStatus, setProductStatus, query, setQuery, category, setCategory, sort, setSort, pageSize, setPageSize, page: currentPage, setPage, totalRows, totalPages, rows: filteredRows.slice((currentPage - 1) * Number(pageSize), currentPage * Number(pageSize)), action };
}
export type InventoryState = ReturnType<typeof useInventory>;

