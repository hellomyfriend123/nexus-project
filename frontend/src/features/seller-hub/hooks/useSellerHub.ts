import { useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { getSession } from '../../../services/auth/session';
import { notify } from '../../../shared/components/Toast';
import { sellerApi, productImagesForUpdate, loadSellerInventory, loadSellerOrders, loadSellerRevenueOrders, flatCategories, messageOf, loadSellerAuctions, mutateAuction, cancelAuction } from '../../../services/api/seller';
import type { Auction, Category, Order } from '../../../services/api/seller';
import { assertProductRetryMatches, productCreationFingerprint } from '../../../shared/utils/productCreationRetry';
import type { PendingProductCreation } from '../../../shared/utils/productCreationRetry';
import { appQueryClient, invalidatePrivate, invalidatePublic, privateQueryKey } from '../../../services/query';
import { useOverviewResource } from './useSellerOverview';
import type { ListingDraft, ProductStatus, SellerTabId, SellerProduct, SellerOrder, SellerAuction } from '../types/sellerHub';

const statusMap: Record<string, SellerOrder['status']> = {
  PENDING: 'pending', CONFIRMED: 'packing', SHIPPING: 'shipping', COMPLETED: 'done', CANCELLED: 'cancelled',
};

function loadAuctions(signal: AbortSignal): Promise<Auction[]> {
  const sellerId = getSession()?.userId;
  return sellerId ? loadSellerAuctions(sellerId, signal) : Promise.reject(new Error('Vui lòng đăng nhập tài khoản người bán.'));
}

export function useSellerHub(sectionOverride?: SellerTabId) {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const activeTab: SellerTabId = sectionOverride ?? (params.get('tab') === 'revenue' ? 'revenue' : params.get('tab') === 'orders' ? 'orders' : params.get('tab') === 'auctions' ? 'auctions' : 'products');
  const setActiveTab = (tab: SellerTabId) => { const next = new URLSearchParams(params); next.set('tab', tab); setParams(next); };
  const enabledInventory = activeTab === 'products' || activeTab === 'auctions' || activeTab === 'revenue';
  const inventoryResource = useOverviewResource('seller-inventory', loadSellerInventory, enabledInventory);
  const revenueResource = useOverviewResource('seller-revenue-orders', loadSellerRevenueOrders, activeTab === 'revenue');
  const ordersResource = useOverviewResource('seller-orders', loadSellerOrders, activeTab === 'orders');
  const auctionsResource = useOverviewResource('seller-auctions', loadAuctions, activeTab === 'auctions');
  const categoriesResource = useOverviewResource('seller-categories', sellerApi.categories, activeTab === 'products');

  const products = useMemo<SellerProduct[]>(() => {
    const data = inventoryResource.data;
    if (!data) return [];
    return data.inventories.flatMap(row => {
      const product = data.products.get(row.productId);
      if (!product) return [];
      return [{
        id: row.id, productId: product.id, description: product.description ?? '', images: product.images,
        primaryImageUrl: product.primaryImageUrl, name: product.name, sku: row.skuCode,
        category: product.categoryName, image: product.primaryImageUrl ?? product.images[0] ?? '',
        stock: row.availableQuantity, status: row.availableQuantity === 0 || row.status === 'LOW_STOCK' ? 'low' : 'ready',
        price: Number(data.skus.get(row.skuId)?.price ?? product.basePrice), note: product.status,
      }];
    });
  }, [inventoryResource.data]);
  const categories = useMemo(() => flatCategories(categoriesResource.data ?? []).filter(category => category.status === 'ACTIVE'), [categoriesResource.data]);
  const apiOrders = ordersResource.data ?? [];
  const orders = useMemo<SellerOrder[]>(() => apiOrders.map(order => ({
    id: order.id, code: order.orderNumber, buyer: order.receiverName ?? 'Xem chi tiết đơn', contact: order.receiverPhone ?? 'N/A',
    items: order.items?.map(item => item.productNameSnapshot).join(', ') ?? 'Xem chi tiết đơn',
    itemCount: String(order.itemCount ?? order.items?.length ?? 'N/A'), total: Number(order.totalAmount),
    method: 'Xem chi tiết vận chuyển', express: false, status: statusMap[order.status] ?? 'pending',
    createdAt: order.createdAt, placedAt: new Date(order.createdAt).toLocaleString('vi-VN'), deadline: 'N/A',
  })), [apiOrders]);
  const auctions = useMemo<SellerAuction[]>(() => {
    const rows = auctionsResource.data ?? [];
    const inventory = inventoryResource.data;
    const skuByProduct = new Map<string, string>();
    for (const item of inventory?.inventories ?? []) {
      if (!skuByProduct.has(item.productId)) skuByProduct.set(item.productId, item.skuCode);
    }
    return rows.map(auction => {
      const product = inventory?.products.get(auction.productId);
      const sku = skuByProduct.get(auction.productId);
      return {
        id: auction.id, productId: auction.productId, createdAt: auction.createdAt, startTime: auction.startTime, endTime: auction.endTime,
        backendStatus: auction.status, roomCode: auction.id,
        product: product?.name ?? `Sản phẩm #${auction.productId.slice(0, 8)}`,
        sku: sku ?? 'N/A', image: product?.primaryImageUrl ?? product?.images[0] ?? '',
        currentBid: Number(auction.currentPrice), startPrice: Number(auction.startingPrice),
        bids: auction.acceptedBidCount ?? 0, watchers: 'N/A',
        endsIn: new Date(auction.endTime).toLocaleString('vi-VN'),
        state: auction.status === 'ACTIVE' ? 'live' : auction.status as SellerAuction['state'],
        topBidder: auction.highestBidderId ?? 'N/A',
      };
    });
  }, [auctionsResource.data, inventoryResource.data]);

  const [draft, setDraft] = useState<ListingDraft>({ name: '', category: '', price: '', stock: '0', buyNow: true, makeOffer: false });
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [sort, setSort] = useState('default');
  const [page, setPage] = useState(1);
  const requestedOrderPage = Number(params.get('orderPage') ?? 1);
  const orderPage = Number.isSafeInteger(requestedOrderPage) && requestedOrderPage > 0 ? requestedOrderPage : 1;
  const setOrderPage = (value: number) => setParams(current => {
    const next = new URLSearchParams(current);
    if (value <= 1) next.delete('orderPage');
    else next.set('orderPage', String(value));
    return next;
  }, { replace: true });
  const [selected, setSelected] = useState<string[]>([]);
  const [collapsed, setCollapsed] = useState(false);
  const [imageNames, setImageNames] = useState<string[]>([]);
  const [reportRange, setReportRange] = useState('6m');
  const [busy, setBusy] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);
  const mutationLock = useRef(false);
  const pendingProduct = useRef<PendingProductCreation | null>(null);

  const auctionFilter = ['live', 'SCHEDULED', 'ENDED', 'CANCELLED'].includes(params.get('auctionStatus') ?? '') ? params.get('auctionStatus')! : 'all';
  const orderFilter = ['pending', 'packing', 'shipping', 'done', 'cancelled'].includes(params.get('status') ?? '') ? params.get('status')! : 'all';
  const orderQuery = params.get('orderQ') ?? '';
  const auctionQuery = params.get('auctionQ') ?? '';
  const orderSort = ['oldest', 'total-asc', 'total-desc'].includes(params.get('orderSort') ?? '') ? params.get('orderSort')! : 'newest';
  const auctionSort = ['newest', 'price-asc', 'price-desc'].includes(params.get('auctionSort') ?? '') ? params.get('auctionSort')! : 'ending';
  function setListFilter(key: string, value: string, defaultValue = 'all') {
    setParams(current => {
      const next = new URLSearchParams(current);
      if (!value || value === defaultValue) next.delete(key);
      else next.set(key, value);
      if (key.startsWith('order') || key === 'status') next.delete('orderPage');
      return next;
    }, { replace: true });
  }
  const setAuctionFilter = (value: string) => setListFilter('auctionStatus', value);
  const setOrderFilter = (value: string) => setListFilter('status', value);
  const setOrderQuery = (value: string) => setListFilter('orderQ', value, '');
  const setAuctionQuery = (value: string) => setListFilter('auctionQ', value, '');
  const setOrderSort = (value: string) => setListFilter('orderSort', value, 'newest');
  const setAuctionSort = (value: string) => setListFilter('auctionSort', value, 'ending');

  const visibleProducts = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('vi');
    const rows = products.filter(product => (product.name + ' ' + product.sku).toLocaleLowerCase('vi').includes(query) && (status === 'all' || product.status === status as ProductStatus));
    if (sort !== 'default') rows.sort((a, b) => sort === 'stock-desc' ? b.stock - a.stock : a.stock - b.stock);
    return rows;
  }, [products, search, status, sort]);
  const visibleAuctions = useMemo(() => {
    const query = auctionQuery.trim().normalize('NFC').toLocaleLowerCase('vi');
    const rows = auctions.filter(auction =>
      (auctionFilter === 'all' || auction.state === auctionFilter) &&
      (auction.product + ' ' + auction.roomCode).normalize('NFC').toLocaleLowerCase('vi').includes(query));
    return rows.sort((a, b) => {
      if (auctionSort === 'price-asc') return a.currentBid - b.currentBid;
      if (auctionSort === 'price-desc') return b.currentBid - a.currentBid;
      if (auctionSort === 'newest') return Date.parse(b.createdAt ?? b.startTime ?? '') - Date.parse(a.createdAt ?? a.startTime ?? '');
      return Date.parse(a.endTime ?? '') - Date.parse(b.endTime ?? '');
    });
  }, [auctions, auctionFilter, auctionQuery, auctionSort]);
  const visibleOrders = useMemo(() => {
    const query = orderQuery.trim().normalize('NFC').toLocaleLowerCase('vi');
    const rows = orders.filter(order => (orderFilter === 'all' || order.status === orderFilter) &&
      order.code.normalize('NFC').toLocaleLowerCase('vi').includes(query));
    return rows.sort((a, b) => {
      if (orderSort === 'total-asc') return a.total - b.total;
      if (orderSort === 'total-desc') return b.total - a.total;
      const byDate = Date.parse(a.createdAt ?? '') - Date.parse(b.createdAt ?? '');
      return orderSort === 'oldest' ? byDate : -byDate;
    });
  }, [orders, orderFilter, orderQuery, orderSort]);
  const pendingOrders = orders.filter(order => order.status === 'pending').length;
  const orderCounts = Object.fromEntries(['all', 'pending', 'packing', 'shipping', 'done', 'cancelled'].map(filter => [filter, filter === 'all' ? orders.length : orders.filter(order => order.status === filter).length]));
  const orderPages = Math.max(1, Math.ceil(visibleOrders.length / 10));
  const currentOrderPage = Math.min(orderPage, orderPages);
  const totalPages = Math.max(1, Math.ceil(visibleProducts.length / 10));
  const currentPage = Math.min(page, totalPages);
  const auctionHasData = auctionsResource.updatedAt !== undefined;
  const orderHasData = ordersResource.updatedAt !== undefined;
  const auctionLoading = auctionsResource.loading || (!inventoryResource.data && inventoryResource.loading);
  const auctionFetching = auctionsResource.fetching || (!inventoryResource.data && inventoryResource.fetching);
  const auctionError = auctionsResource.errorMessage || (!inventoryResource.data ? inventoryResource.errorMessage : '');
  const loading = activeTab === 'orders' ? ordersResource.loading : activeTab === 'auctions' ? auctionLoading : inventoryResource.loading || categoriesResource.loading;
  const error = activeTab === 'orders' ? ordersResource.errorMessage : activeTab === 'auctions' ? auctionError : inventoryResource.errorMessage || categoriesResource.errorMessage;

  function mockAction(label: string) { return label.includes('Tạo phiên') ? void auctionAction(label) : notify.info(label + ' chưa được hỗ trợ.'); }
  async function auctionAction(label: string, id?: string) {
    if (!id && label.includes('Tạo phiên')) { navigate('/seller/auctions/new'); return; }
    if (mutationLock.current) return;
    const row = auctions.find(auction => auction.id === id);
    if (label === 'Sàn bid' && id) { navigate('/products/' + row?.productId + '?auctionId=' + encodeURIComponent(id)); return; }
    mutationLock.current = true; setBusy(true);
    try {
      if (label === 'Hủy phiên' && id) {
        if (!window.confirm('Hủy phiên đấu giá này?')) return;
        await cancelAuction(id);
        await invalidatePrivate('seller-auctions');
        notify.success('Đã hủy phiên.');
        return;
      }
      if (label === 'Chỉnh sửa phiên' && row?.backendStatus !== 'SCHEDULED') { notify.info('Chỉ được sửa phiên SCHEDULED.'); return; }
      const productId = row?.productId ?? window.prompt('ID sản phẩm của bạn:')?.trim();
      if (!productId) return;
      const price = window.prompt('Giá khởi điểm:', String(row?.startPrice ?? ''));
      if (price === null) return;
      const start = window.prompt('Thời gian bắt đầu (ISO 8601):', row?.startTime ?? '');
      if (start === null) return;
      const end = window.prompt('Thời gian kết thúc (ISO 8601):', row?.endTime ?? '');
      if (end === null) return;
      if (!Number.isFinite(Number(price)) || Number(price) <= 0 || !Number.isFinite(Date.parse(start)) || !Number.isFinite(Date.parse(end)) || Date.parse(end) <= Date.parse(start)) { notify.warning('Giá và khoảng thời gian không hợp lệ.'); return; }
      await mutateAuction(id ?? null, { ...(!id ? { productId } : {}), startingPrice: Number(price), startTime: new Date(start).toISOString(), endTime: new Date(end).toISOString() });
      await invalidatePrivate('seller-auctions');
      notify.success('Đã lưu cấu hình đấu giá.');
    } catch (error) { notify.warning(messageOf(error)); }
    finally { mutationLock.current = false; setBusy(false); }
  }

  function updateDraft<K extends keyof ListingDraft>(key: K, value: ListingDraft[K]) { setDraft(previous => ({ ...previous, [key]: value })); }
  function toggleSelected(id: string) { setSelected(previous => previous.includes(id) ? previous.filter(value => value !== id) : [...previous, id]); }
  function toggleAll() {
    const ids = visibleProducts.map(product => product.id);
    setSelected(previous => ids.every(id => previous.includes(id)) ? previous.filter(id => !ids.includes(id)) : [...new Set([...previous, ...ids])]);
  }
  async function changeStock(id: string, delta: number) {
    if (mutationLock.current) return;
    mutationLock.current = true; setBusy(true);
    try { await sellerApi.updateInventory(id, delta > 0 ? 'INCREASE' : 'DECREASE', Math.abs(delta)); await invalidatePrivate('seller-inventory'); }
    catch (error) { notify.warning(messageOf(error)); }
    finally { mutationLock.current = false; setBusy(false); }
  }
  async function submitListing() {
    if (mutationLock.current) return;
    const price = Number(draft.price); const quantity = Number(draft.stock);
    if (!draft.name.trim() || !Number.isFinite(price) || price <= 0 || !draft.stock || !Number.isInteger(quantity) || quantity < 0 || !categories.some(category => category.id === draft.category)) { notify.warning('Nhập tên, danh mục, giá và tồn kho hợp lệ.'); return; }
    if (draft.makeOffer || !draft.buyNow) { notify.warning('Cấu hình trả giá chưa được hỗ trợ. Vui lòng chọn mua ngay.'); return; }
    mutationLock.current = true; setBusy(true);
    try {
      const input = { name: draft.name.trim(), description: '', basePrice: price, categoryId: draft.category, images: [] };
      assertProductRetryMatches(pendingProduct.current, input);
      const id = pendingProduct.current?.id ?? (await sellerApi.createProduct(input)).id;
      pendingProduct.current = { id, fingerprint: productCreationFingerprint(input) };
      await sellerApi.createSku({ productId: id, name: input.name, price, initialTotalQuantity: quantity, initialAvailableQuantity: quantity });
      pendingProduct.current = null;
      setDraft({ name: '', category: '', price: '', stock: '0', buyNow: true, makeOffer: false }); setImageNames([]);
        try {
          const data = await loadSellerInventory();
          appQueryClient.setQueryData(privateQueryKey('seller-inventory'), data);
          void invalidatePublic();
          notify.success('Đã tạo sản phẩm và SKU.');
        } catch (error) {
          void invalidatePrivate('seller-inventory');
          notify.warning('Sản phẩm và SKU đã được tạo thành công, nhưng chưa tải lại được kho. Hãy tải lại trang để xem; không gửi lại sản phẩm. ' + messageOf(error));
        }
    } catch (error) { notify.warning(messageOf(error) + (pendingProduct.current ? ' Sản phẩm đã tạo. Giữ nguyên thông tin sản phẩm, chỉ sửa số lượng rồi thử lại để hoàn tất tồn kho.' : '')); }
    finally { mutationLock.current = false; setBusy(false); }
  }
  async function productAction(label: string, id: string) {
    const row = products.find(product => product.id === id);
    if (!row?.productId || mutationLock.current) return;
    mutationLock.current = true; setBusy(true);
    try {
      if (label === 'Xóa sản phẩm') {
        if (!window.confirm('Xóa sản phẩm này?')) return;
        await sellerApi.deleteProduct(row.productId);
        await Promise.all([invalidatePrivate('seller-inventory'), invalidatePublic()]);
        notify.success('Đã xóa sản phẩm.'); return;
      }
      if (label === 'Chỉnh sửa sản phẩm' || label === 'Quản lý giá') {
        const name = window.prompt('Tên sản phẩm:', row.name); if (name === null) return;
        const description = window.prompt('Mô tả:', row.description ?? ''); if (description === null) return;
        const amount = window.prompt('Giá bán:', String(row.price)); if (amount === null) return;
        const basePrice = Number(amount);
        if (!name.trim() || !Number.isFinite(basePrice) || basePrice <= 0) { notify.warning('Tên và giá không hợp lệ.'); return; }
        await sellerApi.updateProduct(row.productId, { name: name.trim(), description, basePrice, images: productImagesForUpdate(row) });
        await Promise.all([invalidatePrivate('seller-inventory'), invalidatePublic()]);
        notify.success('Đã cập nhật sản phẩm.'); return;
      }
      mockAction(label);
    } catch (error) { notify.warning(messageOf(error)); }
    finally { mutationLock.current = false; setBusy(false); }
  }
  function focusListing() { setCollapsed(false); requestAnimationFrame(() => nameRef.current?.focus()); }

  return {
    skusMap: inventoryResource.data?.skus ?? new Map<string, import('../../../services/api/seller').Sku>(), revenueOrders: revenueResource.data ?? [], revenueLoading: revenueResource.loading || inventoryResource.loading, revenueError: revenueResource.errorMessage || inventoryResource.errorMessage, retryRevenue: () => { revenueResource.retry(); inventoryResource.retry(); },
    orderQuery, setOrderQuery, orderSort, setOrderSort, auctionQuery, setAuctionQuery, auctionSort, setAuctionSort,
    auctions, auctionLoading, auctionFetching, auctionHasData, auctionError, retryAuctions: auctionsResource.retry,
    inventoryCount: products.length, lowStockCount: products.filter(product => product.stock <= 5).length,
    auctionAction, page: currentPage, setPage, totalPages, orderPage: currentOrderPage, setOrderPage, orderPages,
    productAction, loading, error, busy, categories, activeTab, setActiveTab, draft, updateDraft,
    search, setSearch, status, setStatus, sort, setSort, selected, toggleSelected, toggleAll,
    collapsed, setCollapsed, imageNames, setImageNames, nameRef,
    visibleProducts: visibleProducts.slice((currentPage - 1) * 10, currentPage * 10), changeStock, submitListing,
    focusListing, mockAction, auctionFilter, setAuctionFilter, visibleAuctions,
    orderFilter, setOrderFilter, orderHasData, orderFetching: ordersResource.fetching, orderError: ordersResource.errorMessage,
    retryOrders: ordersResource.retry, visibleOrders: visibleOrders.slice((currentOrderPage - 1) * 10, currentOrderPage * 10),
    pendingOrders, orderCounts, reportRange, setReportRange,
  };
}
export type SellerHubState = ReturnType<typeof useSellerHub>;
