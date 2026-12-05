import { attributeKey, variantLabel, type VariantAttribute } from '../../../shared/utils/variantAttributes';
import { appQueryClient, privateQueryKey, fetchAppQuery, invalidatePrivate, invalidatePublic, sessionCacheScope } from '../../../services/query';
import { listingPriceRange, validateListing } from './listingValidation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { notify } from '../../../shared/components/Toast';
import { sellerApi, flatCategories, messageOf } from '../../../services/api/seller';
import type { Category, Sku } from '../../../services/api/seller';
import { assertProductRetryMatches, productCreationFingerprint } from '../../../shared/utils/productCreationRetry';
import type { PendingProductCreation } from '../../../shared/utils/productCreationRetry';
import { MAX_LISTING_IMAGES, persistListingImages, validateListingImage } from '../services/listingMedia';
import type { ListingDraftForm, ListingMediaSlot, ListingVariant } from '../types/createListing';
const TITLE_MAX = 120;
const formatVnd = (value: number) => `${value.toLocaleString('vi-VN')} đ`;
export interface CreateListingOptions {
  /** Called after the product, images, SKU and stock are all persisted. Defaults to navigating
   *  to the inventory page, which is also what the legacy direct URL does. */
  onSuccess?: () => void;
  productId?: string;
  selectedSkuId?: string;
}
export function useCreateListing(options: CreateListingOptions = {}) {
  const navigate = useNavigate();
  const editing = Boolean(options.productId);
  const titleMax = editing ? 200 : TITLE_MAX;
  const [loading, setLoading] = useState(editing);
  const [loadError, setLoadError] = useState('');
  const [loadRevision, setLoadRevision] = useState(0);
  const initialCategory = useRef('');
  const savedSkus = useRef(new Map<string, string>());
  const createdSkus = useRef(new Map<string, string>());
  // Read through a ref so a new callback identity never restarts the submit flow.
  const onSuccess = useRef(options.onSuccess);
  onSuccess.current = options.onSuccess;
  const [draft,setDraft]=useState<ListingDraftForm>({title:'',description:'',sku:'',price:0,dealPrice:0,minOffer:0,quantity:1,brand:'',shutter:'',warranty:'',origin:'',weight:'',length:'',width:'',height:''});
  const [highestPrice, setHighestPrice] = useState('');
  const priceRange = listingPriceRange(draft.price, highestPrice);
  const [variants, setVariants] = useState<ListingVariant[]>([{ id: crypto.randomUUID(), name: '', costPrice: '', price: '', quantity: '1' }]);
  const completedVariants = useRef(new Set<string>());
  const variantSnapshot = useRef('');
  const updateVariant = (id: string, field: 'name' | 'costPrice' | 'price' | 'quantity', value: string) => setVariants(rows => rows.map(row => row.id === id ? { ...row, [field]: value } : row));
  const assignAttributes = (id: string, attributes: VariantAttribute[]) => setVariants(rows => rows.map(row => row.id === id ? { ...row, attributes, name: attributes.length ? variantLabel(attributes) : row.name } : row));
  const [colorInputErrors, setColorInputErrors] = useState<Record<string, boolean>>({});
  const setColorInputValidity = (id: string, valid: boolean) => setColorInputErrors(previous => {
    if (!valid === !!previous[id]) return previous;
    const next = { ...previous }; if (valid) delete next[id]; else next[id] = true; return next;
  });
  const updateVariantColor = (valueId: string, colorHex: string) => setVariants(rows => rows.map(row => ({ ...row, attributes: row.attributes?.map(attribute => attribute.valueId === valueId ? { ...attribute, colorHex } : attribute) })));
  const addCombinations = (combinations: VariantAttribute[][]) => setVariants(rows => {
    const keys = new Set(rows.filter(row => row.attributes?.length).map(row => attributeKey(row.attributes!)));
    const added = combinations.filter(attributes => !keys.has(attributeKey(attributes))).map(attributes => ({ id: crypto.randomUUID(), attributes, name: variantLabel(attributes), costPrice: '', price: '', quantity: '1' }));
    if (!added.length) return rows;
    return [...rows.filter(row => row.skuId || row.name.trim() || row.costPrice.trim() || row.price.trim()), ...added];
  });
  const addVariant = () => setVariants(rows => [...rows, { id: crypto.randomUUID(), name: '', costPrice: '', price: '', quantity: '1' }]);
  const removeVariant = (id: string) => setVariants(rows => rows.length > 1 ? rows.filter(row => row.id !== id || row.skuId || createdSkus.current.has(id)) : rows);
  const [category,setCategory]=useState('');const [categories,setCategories]=useState<Category[]>(() => flatCategories(appQueryClient.getQueryData<Category[]>(privateQueryKey('seller-categories')) ?? []).filter(row => row.status === 'ACTIVE'));
  const [condition,setCondition]=useState('');const [saleModes,setSaleModes]=useState<string[]>(['fixed']);
  const [shippingPayer,setShippingPayer]=useState<'buyer'|'seller'>('buyer');const [accessories,setAccessories]=useState<string[]>([]);
  const [media,setMedia]=useState<ListingMediaSlot[]>([]);const [saved,setSaved]=useState(false);const [errors,setErrors]=useState<string[]>([]);
  const [submitting,setSubmitting]=useState(false);const pendingProduct=useRef<PendingProductCreation|null>(null);const mutationLock=useRef(false);
  useEffect(()=>{const c=new AbortController();fetchAppQuery('seller-categories', undefined, ({ signal }) => sellerApi.categories(signal), { private: true, staleTime: 300_000 }).then(rows=>{if(!c.signal.aborted)setCategories(flatCategories(rows).filter(c=>c.status==='ACTIVE'));}).catch(e=>{if(!c.signal.aborted)notify.warning(messageOf(e));});return()=>c.abort();},[]);
  const urls = useRef(new Set<string>());
  const mediaRef = useRef<ListingMediaSlot[]>([]);
  const uploadedImages = useRef(new Map<string, string>());
  useEffect(() => () => { urls.current.forEach(url => URL.revokeObjectURL(url)); }, []);
  const mockAction = (label:string) => notify.info(label+' chưa được hỗ trợ.');
  function updateDraft<K extends keyof ListingDraftForm>(key: K, value: ListingDraftForm[K]) { setSaved(false); setDraft(previous => ({ ...previous, [key]: value })); }
  function toggleSaleMode(id: string) { setSaved(false); setSaleModes(previous => previous.includes(id) ? previous.filter(value => value !== id) : [...previous, id]); }
  function changeQuantity(delta: number) { updateDraft('quantity', Math.min(99, Math.max(1, draft.quantity + delta))); }
  function removeAccessory(name: string) { setSaved(false); setAccessories(previous => previous.filter(item => item !== name)); }
  function addMedia(files: File[]) {
    if (mutationLock.current) return;
    const added: ListingMediaSlot[] = [];
    for (const file of files) {
      const error = validateListingImage(file);
      if (error) { notify.warning(error); continue; }
      if (mediaRef.current.length + added.length >= MAX_LISTING_IMAGES) { notify.warning('Mỗi sản phẩm tối đa 9 ảnh.'); break; }
      const image = URL.createObjectURL(file);
      urls.current.add(image);
      added.push({ id: crypto.randomUUID(), label: file.name, image, file });
    }
    const nextMedia = [...mediaRef.current, ...added];
    const coverId = nextMedia.find(slot => slot.cover)?.id ?? nextMedia[0]?.id;
    mediaRef.current = nextMedia.map(slot => ({ ...slot, cover: slot.id === coverId }));
    setMedia(mediaRef.current); setSaved(false);
  }
  function removeMedia(id: string) {
    if (mutationLock.current) return;
    const item = mediaRef.current.find(value => value.id === id);
    if (item && urls.current.delete(item.image)) URL.revokeObjectURL(item.image);
    uploadedImages.current.delete(id);
    const remaining = mediaRef.current.filter(value => value.id !== id);
    const coverId = remaining.find(slot => slot.cover)?.id ?? remaining[0]?.id;
    mediaRef.current = remaining.map(slot => ({ ...slot, cover: slot.id === coverId }));
    setMedia(mediaRef.current); setSaved(false);
  }
  function setPrimaryMedia(id: string) {
    if (mutationLock.current || !mediaRef.current.some(slot => slot.id === id)) return;
    mediaRef.current = mediaRef.current.map(slot => ({ ...slot, cover: slot.id === id }));
    setMedia(mediaRef.current); setSaved(false);
  }
  useEffect(() => {
    if (!options.productId) return;
    const id = options.productId;
    const controller = new AbortController();
    const scope = sessionCacheScope();
    const current = () => !controller.signal.aborted && scope === sessionCacheScope();
    setLoading(true); setLoadError('');
    const loadSkus = async () => {
      const result: Sku[] = [];
      for (let page = 0; ; page++) { const data = await sellerApi.skus(page, controller.signal); result.push(...data.content.filter(sku => sku.productId === id)); if (data.last || page + 1 >= data.totalPages) return result; }
    };
    const loadStock = async () => {
      const quantities = new Map<string, number>();
      for (let page = 0; ; page++) {
        const data = await sellerApi.inventories(new URLSearchParams({ productId: id, page: String(page), size: '100' }), controller.signal);
        for (const row of data.content) quantities.set(row.skuId, (quantities.get(row.skuId) ?? 0) + row.availableQuantity);
        if (data.last || page + 1 >= data.totalPages) return quantities;
      }
    };
    Promise.all([sellerApi.product(id, controller.signal), loadSkus(), loadStock(), fetchAppQuery('seller-categories', undefined, ({ signal }) => sellerApi.categories(signal), { private: true, staleTime: 300_000 })]).then(([product, skus, stock, categoryRows]) => {
      if (!current()) return;
      setDraft(previous => ({ ...previous, title: product.name, description: product.description ?? '', price: product.basePrice }));
      const availableCategories = flatCategories(categoryRows).filter(row => row.status === 'ACTIVE' || row.id === product.categoryId);
      setCategories(availableCategories);
      setCategory(product.categoryId); initialCategory.current = product.categoryId;
      const maximum = Math.max(product.basePrice, ...skus.map(sku => sku.price ?? product.basePrice));
      setHighestPrice(maximum > product.basePrice ? String(maximum) : '');
      const rows = skus.map(sku => {
        const row = { id: sku.id, skuId: sku.id, skuCode: sku.skuCode, attributes: sku.attributes ?? [], name: sku.name ?? '', costPrice: sku.costPrice == null ? '' : String(sku.costPrice), price: sku.price == null ? '' : String(sku.price), quantity: String(stock.get(sku.id) ?? 0) };
        savedSkus.current.set(sku.id, JSON.stringify({ attributes: row.attributes, name: row.name.trim(), price: sku.price ?? product.basePrice, ...(sku.costPrice != null ? { costPrice: sku.costPrice } : {}) }));
        return row;
      });
      setVariants(rows.length ? rows : [{ id: crypto.randomUUID(), name: '', costPrice: '', price: '', quantity: '1' }]);
      const images = [...new Set([...product.images, ...(product.primaryImageUrl ? [product.primaryImageUrl] : [])])];
      uploadedImages.current.clear();
      mediaRef.current = images.map((image, index) => {
        const slot = { id: crypto.randomUUID(), label: 'Ảnh sản phẩm ' + (index + 1), image, cover: product.primaryImageUrl ? image === product.primaryImageUrl : index === 0 };
        uploadedImages.current.set(slot.id, image); return slot;
      });
      setMedia(mediaRef.current);
    }).catch(error => { if (current()) setLoadError(messageOf(error)); }).finally(() => { if (current()) setLoading(false); });
    return () => controller.abort();
  }, [options.productId, loadRevision]);
  function saveDraft(){notify.info('Lưu bản nháp chưa được hỗ trợ.');}
  async function submitListing(){
    if(mutationLock.current || loading || loadError)return;
    const next=validateListing(draft,category,saleModes,titleMax);
    if (priceRange.error) next.push(priceRange.error);
    if (Object.values(colorInputErrors).some(Boolean)) next.push('Vui lòng kiểm tra mã HEX hoặc RGB chưa hợp lệ trong phần màu hiển thị.');
    for (const [index, row] of variants.entries()) {
      const price = row.price.trim() ? Number(row.price) : draft.price;
      const cost = row.costPrice.trim() ? Number(row.costPrice) : undefined;
      if (cost === undefined) next.push('Nhập giá vốn cho phân loại ' + (index + 1) + ' (' + (row.name.trim() || 'Chưa đặt tên') + ').');
      if (!row.name.trim() || row.name.length > 200) next.push('Tên phân loại bắt buộc, tối đa 200 ký tự.');
      if (!Number.isFinite(price) || price <= 0 || !Number.isSafeInteger(Math.round(price * 100)) || !/^\d+(\.\d{1,2})?$/.test(String(price))) next.push('Giá phân loại phải lớn hơn 0, tối đa 2 chữ số thập phân.');
      if (priceRange.valid && (price < priceRange.min || price > priceRange.max)) next.push('Giá bán của phân loại ' + (index + 1) + ' phải nằm trong khoảng giá cơ bản đến giá cao nhất.');
      if (cost !== undefined && (!Number.isFinite(cost) || cost < 0 || cost > price || !Number.isSafeInteger(Math.round(cost * 100)) || !/^\d+(\.\d{1,2})?$/.test(row.costPrice))) next.push('Giá vốn phải từ 0 đến giá bán, tối đa 2 chữ số thập phân.');
      if (!row.skuId && (!row.quantity.trim() || !Number.isSafeInteger(Number(row.quantity)) || Number(row.quantity) < 0 || Number(row.quantity) > 2147483647)) next.push('Tồn kho phân loại phải là số nguyên từ 0 đến 2.147.483.647.');
    }
    const structured = variants.filter(row => row.attributes?.length);
    if (structured.some(row => row.attributes!.some(a => !a.optionName.trim() || !a.value.trim() || a.optionName.length > 40 || a.value.length > 80)) || structured.some(row => new Set(row.attributes!.map(a => a.optionId)).size !== row.attributes!.length)) next.push('Thuộc tính bắt buộc có tên và giá trị, không trùng loại thuộc tính.');
    if (new Set(structured.map(row => attributeKey(row.attributes!))).size !== structured.length) next.push('Tổ hợp thuộc tính không được trùng nhau.');
    if (new Set(variants.map(row => row.name.trim().normalize('NFC').toLocaleLowerCase('vi'))).size !== variants.length) next.push('Tên các phân loại không được trùng nhau.');
    if(!categories.some(c=>c.id===category))next.push('Chọn danh mục từ hệ thống.');
    if(saleModes.some(m=>m!=='fixed'))next.push('Màn hình này chỉ hỗ trợ mua ngay; đấu giá/trả giá chưa được lưu.');
    setErrors(next);if(next.length){notify.warning(next[0]);return;}
    if (editing) { await saveExistingProduct(); return; }
    mutationLock.current=true;setSubmitting(true);
    let saveStep = 'Tạo sản phẩm';
    try{
      const input={name:draft.title.trim(),description:draft.description.trim(),basePrice:draft.price,categoryId:category,images:[]};
      assertProductRetryMatches(pendingProduct.current,input);
      const id=pendingProduct.current?.id ?? (await sellerApi.createProduct(input)).id;
      pendingProduct.current={id,fingerprint:productCreationFingerprint(input)};
      // PUT replaces editable fields: preserve the guarded creation snapshot.
      // Finish media before SKU creation so upload retries cannot duplicate a SKU.
      await persistListingImages(id,mediaRef.current,uploadedImages.current,
        (productId, file) => { saveStep = 'Tải ảnh sản phẩm'; return sellerApi.uploadProductImage(productId, file); },
        images => { saveStep = 'Lưu ảnh vào sản phẩm'; return sellerApi.updateProduct(id,{name:input.name,description:input.description,basePrice:input.basePrice,images}); });
      const snapshot = JSON.stringify({ highestPrice, variants });
      if (completedVariants.current.size && variantSnapshot.current !== snapshot) throw new Error('Một số phân loại đã được lưu. Giữ nguyên khoảng giá và các phân loại để thử lại các dòng còn thiếu.');
      variantSnapshot.current = snapshot;
      for (const row of variants) {
        if (completedVariants.current.has(row.id)) continue;
        saveStep = 'Tạo SKU và tồn kho (' + row.name.trim() + ')';
        await sellerApi.createSku({ productId: id, name: row.name.trim(), attributes: row.attributes ?? [], ...(row.costPrice.trim() ? { costPrice: Number(row.costPrice) } : {}), price: row.price.trim() ? Number(row.price) : input.basePrice, initialTotalQuantity: Number(row.quantity), initialAvailableQuantity: Number(row.quantity) });
        completedVariants.current.add(row.id);
      }
      void invalidatePrivate('seller-inventory'); void invalidatePublic();
      pendingProduct.current=null;notify.success('Đã lưu sản phẩm, SKU và tồn kho.');
      if(onSuccess.current)onSuccess.current();
      else navigate('/seller/products',{state:{listingPublished:true}});
    }catch(e){
      const message = saveStep + ': ' + messageOf(e) + (pendingProduct.current ? ' Sản phẩm đã tạo; giữ nguyên tên, mô tả, giá và danh mục rồi thử lại để hoàn tất ảnh, SKU và tồn kho.' : '');
      setErrors([message]);
      notify.warning(message);
    }finally{mutationLock.current=false;setSubmitting(false);}
  }
  async function saveExistingProduct() {
    if (!options.productId) return;
    const id = options.productId;
    const scope = sessionCacheScope();
    const checkSession = () => { if (!scope || scope !== sessionCacheScope()) throw new Error('Phiên đăng nhập đã thay đổi.'); };
    mutationLock.current = true; setSubmitting(true);
    try {
      checkSession();
      await persistListingImages(id, mediaRef.current, uploadedImages.current,
        async (productId, file) => { checkSession(); return sellerApi.uploadProductImage(productId, file); },
        async images => { checkSession(); return sellerApi.updateProduct(id, { name: draft.title.trim(), description: draft.description.trim(), basePrice: draft.price, images }); });
      checkSession();
      if (category !== initialCategory.current) { await sellerApi.assignCategory(id, category); checkSession(); initialCategory.current = category; }
      for (const row of variants) {
        checkSession();
        const skuId = row.skuId ?? createdSkus.current.get(row.id);
        const payload = { attributes: row.attributes ?? [], name: row.name.trim(), price: row.price.trim() ? Number(row.price) : draft.price, ...(row.costPrice.trim() ? { costPrice: Number(row.costPrice) } : {}) };
        const fingerprint = JSON.stringify(payload);
        if (skuId) {
          if (savedSkus.current.get(skuId) !== fingerprint) { await sellerApi.updateSku(skuId, payload); checkSession(); savedSkus.current.set(skuId, fingerprint); }
        } else {
          const sku = await sellerApi.createSku({ productId: id, ...payload, initialTotalQuantity: Number(row.quantity), initialAvailableQuantity: Number(row.quantity) });
          checkSession(); createdSkus.current.set(row.id, sku.id); savedSkus.current.set(sku.id, fingerprint);
          setVariants(current => current.map(item => item.id === row.id ? { ...item, skuId: sku.id, skuCode: sku.skuCode } : item));
        }
      }
      checkSession(); notify.success('Đã cập nhật sản phẩm và các phân loại.'); onSuccess.current?.();
    } catch (error) { if (scope === sessionCacheScope()) setErrors([messageOf(error) + ' Một số thay đổi có thể đã được lưu. Thông tin đang nhập được giữ lại để bạn thử lại.']); }
    finally {
      if (scope === sessionCacheScope()) { void invalidatePrivate('seller-inventory'); void invalidatePublic(); setSubmitting(false); }
      mutationLock.current = false;
    }
  }
  const titleLength = draft.title.length;
  const discountPercent = draft.price > 0 ? Math.round(((draft.price - draft.dealPrice) / draft.price) * 100) : 0;
  const serviceFee = Math.round(draft.price * 0.03);
  const netEarnings = draft.price - serviceFee;
  const formatted = useMemo(() => ({ dealPrice: formatVnd(draft.dealPrice), price: formatVnd(draft.price), minOffer: formatVnd(draft.minOffer), serviceFee: formatVnd(serviceFee), netEarnings: formatVnd(netEarnings) }), [draft.dealPrice, draft.price, draft.minOffer, serviceFee, netEarnings]);
  return { removeSavedVariant: (skuId: string) => { setVariants(rows => rows.filter(row => row.skuId !== skuId)); savedSkus.current.delete(skuId); }, editing, loading, loadError, retryLoad: () => setLoadRevision(value => value + 1), selectedSkuId: options.selectedSkuId, highestPrice, setHighestPrice, priceRange, variants, assignAttributes, updateVariantColor, setColorInputValidity, addCombinations, updateVariant, addVariant, removeVariant, categories, submitting, draft, updateDraft, category, setCategory, condition, setCondition, saleModes, toggleSaleMode, shippingPayer, setShippingPayer, accessories, removeAccessory, changeQuantity, titleLength, titleMax, titleOverLimit: titleLength > titleMax, discountPercent, formatted, submitListing, mockAction, saveDraft, saved, errors, media, addMedia, removeMedia, setPrimaryMedia };
}
export type CreateListingState = ReturnType<typeof useCreateListing>;
