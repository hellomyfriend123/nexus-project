package com.nexus.commerce.service.impl;

import com.nexus.common.event.OrderCreatedEvent;
import com.nexus.common.event.SystemEvent;
import com.nexus.commerce.dto.buyer.CheckoutRequest;
import com.nexus.commerce.dto.buyer.OrderResponse;
import com.nexus.commerce.entity.Cart;
import com.nexus.commerce.entity.CartItem;
import com.nexus.commerce.entity.DiscountCode;
import com.nexus.commerce.entity.Order;
import com.nexus.commerce.entity.OrderItem;
import com.nexus.commerce.enums.CartStatus;
import com.nexus.commerce.enums.OrderStatus;
import com.nexus.commerce.enums.OrderType;
import com.nexus.commerce.enums.PaymentMethod;
import com.nexus.commerce.mapper.CartMapper;
import com.nexus.commerce.mapper.MoneyUtils;
import com.nexus.commerce.mapper.OrderMapper;
import com.nexus.commerce.repository.CartItemRepository;
import com.nexus.commerce.repository.CartRepository;
import com.nexus.commerce.repository.OrderItemRepository;
import com.nexus.commerce.repository.OrderRepository;
import com.nexus.commerce.service.CheckoutService;
import com.nexus.commerce.service.PromotionService;
import com.nexus.common.exception.BusinessException;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.BigInteger;
import java.security.SecureRandom;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Cài đặt checkout — FR-19 (đặt hàng) và FR-22 (sinh Order + OrderItem).
 *
 * <p>Một lần checkout tạo một đơn riêng cho mỗi Seller để tương thích với luồng quản lý đơn của Seller.
 * Mã giảm giá được tính một lần trên tổng tiền hàng và chia theo tỷ trọng giữa các đơn.</p>
 *
 * <p><b>Công thức tiền:</b> {@code totalAmount = subtotal - discount + shippingFee}, mọi bước
 * làm tròn {@code setScale(2, HALF_UP)}.</p>
 *
 * <p><b>Phí vận chuyển:</b> giai đoạn CRUD chưa có module tính phí (Fulfillment chưa được nối)
 * nên tạm đặt 0.00; cấu hình/địa chỉ giao hàng chỉ được lưu làm snapshot.</p>
 */
@Service
@RequiredArgsConstructor
@Transactional
public class CheckoutServiceImpl implements CheckoutService {

    /** Bảng chữ-số sinh hậu tố đơn hàng; {@link SecureRandom} để tránh trùng khi nhiều request song song. */
    private static final String ORDER_NUMBER_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    private static final int ORDER_NUMBER_SUFFIX_LENGTH = 6;
    private static final DateTimeFormatter ORDER_NUMBER_DATE = DateTimeFormatter.ofPattern("yyyyMMdd");
    private static final int MAX_ORDER_NUMBER_ATTEMPTS = 5;

    private static final SecureRandom RANDOM = new SecureRandom();

    private final com.nexus.commerce.service.ProductAvailabilityVerifier productAvailabilityVerifier;
    private final CartRepository cartRepository;
    private final CartItemRepository cartItemRepository;
    private final OrderRepository orderRepository;
    private final OrderItemRepository orderItemRepository;
    private final PromotionService promotionService;
    private final ApplicationEventPublisher eventPublisher;

    @Override
    public List<OrderResponse> checkout(UUID buyerId, CheckoutRequest request) {
        if (request == null) {
            throw new BusinessException("Thiếu dữ liệu checkout");
        }

        Cart cart = cartRepository.findByBuyerIdAndStatus(buyerId, CartStatus.ACTIVE)
                .orElseThrow(() -> new BusinessException("Buyer chưa có giỏ hàng đang hoạt động để thanh toán"));

        List<CartItem> allCartItems = cartItemRepository.findAllByCartId(cart.getId());
        if (allCartItems.isEmpty()) {
            throw new BusinessException("Giỏ hàng đang trống, không thể đặt hàng");
        }
        List<CartItem> cartItems = selectCheckoutItems(allCartItems, request.cartItemIds());
        productAvailabilityVerifier.verify(cartItems.stream().map(CartItem::getProductId).toList());
        productAvailabilityVerifier.verifyStock(cartItems.stream().map(i -> new com.nexus.commerce.service.ProductAvailabilityVerifier.PurchaseLine(i.getProductId(),i.getSkuId(),i.getQuantity())).toList());

        Map<UUID, List<CartItem>> itemsBySeller = groupItemsBySeller(cartItems);
        if (itemsBySeller.size() > 1 && request.paymentMethod() != PaymentMethod.COD) {
            throw new BusinessException("Checkout nhiều Seller hiện chỉ hỗ trợ thanh toán COD");
        }
        eventPublisher.publishEvent(SystemEvent.of("CheckoutStarted", buyerId, "Người mua bắt đầu thanh toán",
                Map.of("cartId", cart.getId(), "itemCount", cartItems.size(),
                        "sellerCount", itemsBySeller.size())));

        // Snapshot dòng hàng: tên và giá được chốt tại thời điểm đặt.
        // TODO (business logic): giá và tên sản phẩm phải lấy từ Catalog; kiểm tra tồn kho phải gọi Fulfillment.
        //       Hiện nhận từ request để phục vụ giai đoạn CRUD.
        BigDecimal subtotal = CartMapper.calculateSubtotal(cartItems);

        BigDecimal discount = BigDecimal.ZERO.setScale(MoneyUtils.SCALE);
        DiscountCode appliedCode = null;
        if (request.discountCode() != null && !request.discountCode().isBlank()) {
            appliedCode = promotionService.resolveForCheckout(request.discountCode(), subtotal);
            discount = promotionService.calculateDiscountAmount(appliedCode, subtotal);
        }

        // TODO (business logic): phí vận chuyển phải lấy từ Fulfillment (theo kho/địa chỉ).
        //       Giai đoạn CRUD chưa nối module nên tạm để 0.00.
        Map<UUID, BigDecimal> discountBySeller = allocateDiscount(itemsBySeller, subtotal, discount);
        List<OrderResponse> responses = new ArrayList<>(itemsBySeller.size());

        for (Map.Entry<UUID, List<CartItem>> entry : itemsBySeller.entrySet()) {
            UUID sellerId = entry.getKey();
            List<CartItem> sellerItems = entry.getValue();
            BigDecimal sellerSubtotal = CartMapper.calculateSubtotal(sellerItems);
            BigDecimal sellerDiscount = discountBySeller.get(sellerId);
            BigDecimal shippingFee = BigDecimal.ZERO.setScale(MoneyUtils.SCALE);
            BigDecimal sellerTotal = MoneyUtils.money(sellerSubtotal.subtract(sellerDiscount).add(shippingFee));

            Order order = Order.builder()
                    .orderNumber(generateOrderNumber())
                    .buyerId(buyerId)
                    .sellerId(sellerId)
                    .orderType(OrderType.DIRECT)
                    .status(OrderStatus.PENDING)
                    .subtotal(sellerSubtotal)
                    .discount(sellerDiscount)
                    .shippingFee(shippingFee)
                    .totalAmount(sellerTotal)
                    .shippingAddress(request.shippingAddress())
                    .receiverName(request.receiverName())
                    .receiverPhone(request.receiverPhone())
                    .discountCode(appliedCode == null ? null : appliedCode.getCode())
                    .build();
            Order savedOrder = orderRepository.save(order);

            List<OrderItem> orderItems = new ArrayList<>(sellerItems.size());
            for (CartItem cartItem : sellerItems) {
                orderItems.add(OrderItem.builder()
                        .orderId(savedOrder.getId())
                        .productId(cartItem.getProductId())
                        .skuId(cartItem.getSkuId())
                        .sellerId(cartItem.getSellerId())
                        // Snapshot name remains productId until the catalog checkout integration is added.
                        .productNameSnapshot(resolveProductNameSnapshot(cartItem))
                        .skuCodeSnapshot(null)
                        .quantity(cartItem.getQuantity())
                        .unitPrice(MoneyUtils.money(cartItem.getUnitPrice()))
                        .subtotal(MoneyUtils.money(cartItem.lineTotal()))
                        .build());
            }
            orderItemRepository.saveAll(orderItems);
            eventPublisher.publishEvent(new OrderCreatedEvent(
                    buyerId, sellerId, savedOrder.getId(), savedOrder.getOrderNumber()));
            responses.add(OrderMapper.toResponse(savedOrder, orderItems));
        }

        // Keep unchecked rows in the active cart for a later checkout.
        if (cartItems.size() == allCartItems.size()) {
            cart.setStatus(CartStatus.CONVERTED);
        } else {
            cartItemRepository.deleteAll(cartItems);
            List<CartItem> remainingItems = allCartItems.stream()
                    .filter(item -> !cartItems.contains(item))
                    .toList();
            cart.setSubtotal(CartMapper.calculateSubtotal(remainingItems));
        }
        cartRepository.save(cart);

        // FR-20/48: chỉ tăng lượt dùng khi checkout thành công.
        if (appliedCode != null) {
            promotionService.registerUsage(appliedCode);
        }

        return List.copyOf(responses);
    }

    // ------------------------------------------------------------------ nội bộ

    private List<CartItem> selectCheckoutItems(List<CartItem> allCartItems, List<UUID> requestedIds) {
        if (requestedIds == null) {
            return allCartItems;
        }
        if (requestedIds.isEmpty()) {
            throw new BusinessException("Vui lòng chọn ít nhất một sản phẩm để đặt hàng");
        }

        Set<UUID> uniqueIds = new HashSet<>(requestedIds);
        List<CartItem> selectedItems = allCartItems.stream()
                .filter(item -> uniqueIds.contains(item.getId()))
                .toList();
        if (uniqueIds.size() != requestedIds.size() || selectedItems.size() != requestedIds.size()) {
            throw new BusinessException("Một hoặc nhiều sản phẩm được chọn không còn trong giỏ hàng");
        }
        return selectedItems;
    }

    private Map<UUID, List<CartItem>> groupItemsBySeller(List<CartItem> cartItems) {
        Map<UUID, List<CartItem>> itemsBySeller = new LinkedHashMap<>();
        for (CartItem item : cartItems) {
            if (item.getSellerId() == null) {
                throw new BusinessException("Không xác định được Seller của một sản phẩm trong giỏ hàng");
            }
            itemsBySeller.computeIfAbsent(item.getSellerId(), ignored -> new ArrayList<>()).add(item);
        }
        if (itemsBySeller.isEmpty()) {
            throw new BusinessException("Không xác định được Seller của các sản phẩm trong giỏ hàng");
        }

        return itemsBySeller;
    }

    /**
     * Chia discount theo tỷ trọng tiền hàng, dùng phép chia nguyên theo đơn vị 0.01 để tổng phần
     * giảm của các đơn luôn bằng đúng discount đã xác nhận cho toàn giỏ.
     */
    private Map<UUID, BigDecimal> allocateDiscount(
            Map<UUID, List<CartItem>> itemsBySeller, BigDecimal subtotal, BigDecimal discount) {
        Map<UUID, BigDecimal> allocated = new LinkedHashMap<>();
        if (discount.signum() == 0) {
            itemsBySeller.keySet().forEach(sellerId ->
                    allocated.put(sellerId, BigDecimal.ZERO.setScale(MoneyUtils.SCALE)));
            return allocated;
        }
        BigInteger totalUnits = subtotal.movePointRight(MoneyUtils.SCALE).toBigIntegerExact();
        BigInteger discountUnits = discount.movePointRight(MoneyUtils.SCALE).toBigIntegerExact();
        List<DiscountShare> shares = new ArrayList<>(itemsBySeller.size());
        BigInteger allocatedUnits = BigInteger.ZERO;

        for (Map.Entry<UUID, List<CartItem>> entry : itemsBySeller.entrySet()) {
            BigDecimal sellerSubtotal = CartMapper.calculateSubtotal(entry.getValue());
            BigInteger sellerUnits = sellerSubtotal.movePointRight(MoneyUtils.SCALE).toBigIntegerExact();
            BigInteger[] share = discountUnits.multiply(sellerUnits).divideAndRemainder(totalUnits);
            shares.add(new DiscountShare(entry.getKey(), share[0], share[1]));
            allocatedUnits = allocatedUnits.add(share[0]);
        }

        int remainingUnits = discountUnits.subtract(allocatedUnits).intValueExact();
        shares.sort(Comparator.comparing(DiscountShare::remainder).reversed());
        for (int index = 0; index < shares.size(); index++) {
            DiscountShare share = shares.get(index);
            BigInteger shareUnits = share.units().add(index < remainingUnits ? BigInteger.ONE : BigInteger.ZERO);
            allocated.put(share.sellerId(), new BigDecimal(shareUnits, MoneyUtils.SCALE));
        }
        return allocated;
    }

    private record DiscountShare(UUID sellerId, BigInteger units, BigInteger remainder) { }

    /**
     * Sinh mã đơn dạng {@code ORD-yyyyMMdd-XXXXXX}, kiểm tra trùng trong DB.
     * Bảng {@code orders} có unique index trên {@code order_number} nên đây là lớp bảo vệ thứ hai.
     */
    private String generateOrderNumber() {
        String datePart = LocalDate.now(ZoneId.systemDefault()).format(ORDER_NUMBER_DATE);
        for (int attempt = 0; attempt < MAX_ORDER_NUMBER_ATTEMPTS; attempt++) {
            String candidate = "ORD-" + datePart + "-" + randomSuffix();
            if (!orderRepository.existsByOrderNumber(candidate)) {
                return candidate;
            }
        }
        throw new BusinessException("Không sinh được mã đơn hàng duy nhất, vui lòng thử lại");
    }

    private String randomSuffix() {
        StringBuilder suffix = new StringBuilder(ORDER_NUMBER_SUFFIX_LENGTH);
        for (int i = 0; i < ORDER_NUMBER_SUFFIX_LENGTH; i++) {
            suffix.append(ORDER_NUMBER_CHARS.charAt(RANDOM.nextInt(ORDER_NUMBER_CHARS.length())));
        }
        return suffix.toString();
    }

    /**
     * Tên sản phẩm để snapshot. Giai đoạn CRUD chưa nối Catalog và {@code cart_items} không lưu tên,
     * nên dùng productId làm nhãn tạm — KHÔNG được coi là dữ liệu cuối cùng.
     */
    private String resolveProductNameSnapshot(CartItem cartItem) {
        String productId = cartItem.getProductId() == null ? "không xác định" : cartItem.getProductId().toString();
        return "Sản phẩm " + productId;
    }
}
