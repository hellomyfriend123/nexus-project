import { useNavigate } from 'react-router-dom';
import { getProductSkus, type CatalogProductSku } from '../../../services/api/catalog';
import { getSession } from '../../../services/api/auth';
import { useRef, useState } from 'react';
import type { CatalogProduct } from '../services/catalog.api';
import { commerceApi } from '../../../services/api/commerce';
import { apiErrorMessage } from '../../../services/api/client';
import { notify } from '../../../shared/components/Toast';
export default function AddToCartButton({ product, label = '🛒 Thêm giỏ', quantity = 1, sku, skuSelectionResolved = false, disabled = false, onSkuChanged, onAdded, className = "nx-button nx-button-primary" }: { product: CatalogProduct; label?: string; quantity?: number; sku?: CatalogProductSku | null; skuSelectionResolved?: boolean; disabled?: boolean; onSkuChanged?: () => void; onAdded?: () => void; className?: string }) {
 const navigate = useNavigate();
 const roles = getSession()?.roles;
 const sellerOnly = roles?.includes('SELLER') && !roles.includes('BUYER');
 const lock = useRef(false);
 const [pending, setPending] = useState(false);
 async function add() { if (lock.current || disabled || !Number.isSafeInteger(quantity) || quantity < 1) return;
 const session = getSession();
 if (!session) { notify.info('Vui lòng đăng nhập tài khoản người mua để thêm vào giỏ hàng.'); return; }
 if (!session.roles.includes('BUYER')) { notify.error('Chỉ tài khoản có vai trò người mua mới được sử dụng giỏ hàng.'); return; }


 lock.current = true; setPending(true);
 try {
 const variants = await getProductSkus(product.id);
 if (getSession()?.accessToken !== session.accessToken) return;
 const selected = sku ? variants.find(row => row.id === sku.id) : null;
 if (variants.length && (!skuSelectionResolved || !selected)) { onSkuChanged?.(); navigate('/products/' + product.id); notify.info('Vui lòng chọn phân loại sản phẩm.'); return; }
 if (sku && !selected) { onSkuChanged?.(); notify.warning('Phân loại đã thay đổi. Vui lòng tải lại sản phẩm.'); return; }
 if (selected?.sellingEnabled === false) { onSkuChanged?.(); notify.warning('Phân loại đang tạm ngừng bán. Vui lòng chọn phân loại khác.'); return; }
 if (selected && quantity > selected.availableQuantity) { onSkuChanged?.(); notify.warning('Số lượng bạn chọn hiện không khả dụng. Vui lòng giảm số lượng hoặc chọn phân loại khác.'); return; }
 const unitPrice = selected?.price ?? product.basePrice;
 if (!Number.isFinite(unitPrice) || unitPrice <= 0) { notify.warning('Sản phẩm chưa có giá mua hợp lệ.'); return; }
 if (sku && unitPrice !== (sku.price ?? product.basePrice)) { onSkuChanged?.(); notify.warning('Giá phân loại đã thay đổi. Vui lòng tải lại sản phẩm trước khi thêm.'); return; }
 await commerceApi.add({ productId: product.id, skuId: selected?.id ?? null, sellerId: product.sellerId, productName: product.name, quantity, unitPrice });
 if (getSession()?.accessToken !== session.accessToken) return;
 window.dispatchEvent(new Event('nexus:cart-changed')); notify.success('Đã thêm sản phẩm vào giỏ hàng.'); onAdded?.();
 } catch (error) { notify.error(apiErrorMessage(error)); } finally { lock.current = false; setPending(false); }
 }
 return <button className={className} style={sellerOnly ? { opacity: 0.5 } : undefined} title={sellerOnly ? "Giỏ hàng dành cho người mua" : undefined} type="button" disabled={disabled || sku?.sellingEnabled === false || product.sellingEnabled === false || sellerOnly || pending || product.status !== 'ACTIVE' || !Number.isInteger(quantity) || quantity < 1} onClick={add}>{pending ? 'Đang thêm…' : label}</button>;
}
