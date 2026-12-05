import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ApiError } from '../../../services/api/client';
import { getSession } from '../../../services/api/auth';
import { messageOf, type Auction } from '../../../services/api/seller';
import { createAuction, createAuctionDraft, getAuctionProducts, getCachedAuctionProducts } from '../services/auctionService';
import type { AuctionDraft, AuctionProduct } from '../types/createAuction';
import { getAuctionEndDate } from '../utils/auctionFormatting';
import { auctionFieldErrors } from '../utils/auctionValidation';
export interface CreateAuctionOptions {
  enabled?: boolean;
  /** Preselected product, used when the dialog is opened from an inventory row. */
  initialProductId?: string | null;
  initialSkuId?: string | null;
  /** Called once the auction has been created successfully. */
  onSuccess?: (auction: Auction) => void;
}
export function useCreateAuction(options: CreateAuctionOptions = {}) {
  const [params] = useSearchParams();
  // The URL is the fallback so direct visits to /seller/auctions/new?productId=… still preselect.
  const requestedProductId = options.initialProductId ?? params.get('productId');
  const requestedSkuId = options.initialSkuId ?? params.get('skuId');
  const onSuccess = useRef(options.onSuccess);
  onSuccess.current = options.onSuccess;
  const [products, setProducts] = useState<AuctionProduct[]>(() => getCachedAuctionProducts(getSession()?.userId ?? ''));
  const [draft, setDraft] = useState(() => ({ ...createAuctionDraft(), productId: products.some(row => row.id === requestedProductId) ? requestedProductId! : '', skuId: products.find(row => row.id === requestedProductId)?.variants.some(row => row.id === requestedSkuId && row.available > 0) ? requestedSkuId! : '' }));
  const [errors, setErrors] = useState<string[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(() => products.length === 0);
  const [loadError, setLoadError] = useState('');
  const [reload, setReload] = useState(0);
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<Auction | null>(null);
  const [preview, setPreview] = useState(false);
  const lock = useRef(false);
  const edited = useRef(false);
  const [uncertain, setUncertain] = useState(false);
  const sessionKey = () => { const session = getSession(); return session?.roles.includes('SELLER') ? session.userId + ':' + session.accessToken : ''; };
  const identity = useRef(sessionKey());
  const revision = useRef(0);
  useEffect(() => {
    const changed = () => {
      const key = sessionKey();
      if (key === identity.current) return;
      identity.current = key; revision.current++; lock.current = false;
      edited.current = false; setSubmitted(false); setProducts([]); setDraft(createAuctionDraft()); setErrors([]); setCreated(null);
      setBusy(false); setUncertain(false); setLoading(true); setLoadError(''); setReload(value => value + 1);
    };
    window.addEventListener('nexus:session-changed', changed);
    window.addEventListener('storage', changed);
    return () => { window.removeEventListener('nexus:session-changed', changed); window.removeEventListener('storage', changed); };
  }, []);
  useEffect(() => {
    if (options.enabled === false) return;
    const controller = new AbortController();
    const session = getSession();
    const sellerId = session?.roles.includes('SELLER') ? session.userId : undefined;
    const key = sessionKey();
    const cached = getCachedAuctionProducts(sellerId ?? '');
    setProducts(cached); setLoading(cached.length === 0); setLoadError('');
    Promise.resolve().then(() => {
      if (!sellerId) throw new Error('Vui lòng đăng nhập tài khoản người bán.');
      return getAuctionProducts(sellerId, controller.signal, reload > 0);
    }).then(rows => {
      if (!controller.signal.aborted && key === sessionKey()) {
        setProducts(rows);
        if (requestedProductId) setDraft(previous => {
          const selected = rows.find(row => row.id === requestedProductId);
          if (!selected || (previous.productId && previous.productId !== requestedProductId) || previous.skuId) return previous;
          const available = selected.variants.filter(row => row.available > 0);
          const skuId = available.find(row => row.id === requestedSkuId)?.id ?? (available.length === 1 ? available[0].id : '');
          return { ...previous, productId: requestedProductId, skuId };
        });
      }
    }).catch(error => { if (!controller.signal.aborted && key === sessionKey()) setLoadError(messageOf(error)); })
      .finally(() => { if (!controller.signal.aborted && key === sessionKey()) setLoading(false); });
    return () => controller.abort();
  }, [reload, requestedProductId, requestedSkuId, options.enabled]);
  const product = products.find(item => item.id === draft.productId);
  const selectedSku = product?.variants.find(row => row.id === draft.skuId);
  function validateFields() {
    const fields = auctionFieldErrors(draft);
    if (draft.productId && !product) fields.productId = 'Sản phẩm không còn khả dụng. Vui lòng chọn lại.';
    if (product && draft.skuId && (!selectedSku || selectedSku.available < 1)) fields.skuId = 'Phân loại đã hết hàng hoặc không còn khả dụng. Vui lòng chọn lại.';
    return fields;
  }
  const fieldErrors = submitted ? validateFields() : {};
  function update<K extends keyof AuctionDraft>(key: K, value: AuctionDraft[K]) {
    if (!lock.current && !created && !uncertain) { edited.current = true; setErrors([]); setDraft(previous => ({ ...previous, [key]: value })); }
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (lock.current || created || uncertain || loading || loadError) return;
    if (!sessionKey() || sessionKey() !== identity.current) {
      setErrors(['Phiên đăng nhập đã thay đổi hoặc hết hạn. Vui lòng đăng nhập người bán và tải lại trang.']); return;
    }
    setSubmitted(true);
    setErrors([]);
    if (Object.keys(validateFields()).length) {
      const form = event.currentTarget;
      requestAnimationFrame(() => form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    lock.current = true; setBusy(true);
    const attempt = revision.current;
    const key = sessionKey();
    const current = () => attempt === revision.current && key === sessionKey();
    try { const auction = await createAuction(draft, products); if (current()) { setCreated(auction); onSuccess.current?.(auction); } }
    catch (error) {
      if (current()) {
        const unknownOutcome = !(error instanceof ApiError) || error.status < 400 || error.status >= 500 || error.status === 408;
        setUncertain(unknownOutcome);
        if (!unknownOutcome && /tồn|hết hàng|SKU|khả dụng/i.test(messageOf(error))) setReload(value => value + 1);
        setErrors([unknownOutcome ? 'Chưa xác nhận được kết quả tạo phiên. Kiểm tra danh sách phiên trong Seller Hub trước khi tạo lại để tránh trùng lặp. ' + messageOf(error) : messageOf(error)]);
      }
    }
    finally { if (attempt === revision.current) { lock.current = false; setBusy(false); } }
  }
  function togglePreview() {
    setPreview(value => !value);
    document.getElementById('sca-preview')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  return { products, draft, errors, fieldErrors, dirty: edited.current, loading, loadError, busy, created, uncertain, preview, product, selectedSku,
    endDate: getAuctionEndDate(draft), update, selectProduct: (id: string) => { if (!lock.current && !created && !uncertain) { edited.current = true; setErrors([]); const variants = products.find(row => row.id === id)?.variants.filter(row => row.available > 0) ?? []; setDraft(previous => ({ ...previous, productId: id, skuId: variants.length === 1 && variants[0].available > 0 ? variants[0].id : '' })); } }, submit,
    togglePreview, retry: () => { setLoading(true); setLoadError(''); setReload(value => value + 1); },
    focusProduct: () => document.getElementById('sca-product')?.focus() };
}
export type CreateAuctionState = ReturnType<typeof useCreateAuction>;
