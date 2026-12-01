package com.nexus.commerce.service.impl;

import com.nexus.common.event.OrderCreatedEvent;
import com.nexus.common.event.SystemEvent;
import com.nexus.commerce.dto.buyer.CheckoutRequest;
import com.nexus.commerce.dto.buyer.OrderResponse;
import com.nexus.commerce.entity.Cart;
import com.nexus.commerce.entity.CartItem;
import com.nexus.commerce.entity.DiscountCode;
import com.nexus.commerce.entity.Order;
import com.nexus.commerce.enums.CartStatus;
import com.nexus.commerce.enums.OrderStatus;
import com.nexus.commerce.enums.PaymentMethod;
import com.nexus.commerce.repository.CartItemRepository;
import com.nexus.commerce.repository.CartRepository;
import com.nexus.commerce.repository.OrderItemRepository;
import com.nexus.commerce.repository.OrderRepository;
import com.nexus.commerce.service.PromotionService;
import com.nexus.common.exception.BusinessException;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CheckoutServiceImplTest {

    @Mock private CartRepository cartRepository;
    @Mock private CartItemRepository cartItemRepository;
    @Mock private OrderRepository orderRepository;
    @Mock private OrderItemRepository orderItemRepository;
    @Mock private PromotionService promotionService;
    @Mock private ApplicationEventPublisher eventPublisher;
    @InjectMocks private CheckoutServiceImpl checkoutService;

    @Test
    @DisplayName("Mixed-seller checkout creates one order per seller and allocates one cart discount proportionally")
    void checkout_mixedSellers_createsGroupedOrdersAndAllocatesDiscount() {
        UUID buyerId = UUID.randomUUID();
        UUID cartId = UUID.randomUUID();
        UUID sellerA = UUID.randomUUID();
        UUID sellerB = UUID.randomUUID();
        Cart cart = activeCart(buyerId, cartId);
        List<CartItem> cartItems = List.of(
                item(cartId, sellerA, "60.00"),
                item(cartId, sellerA, "40.00"),
                item(cartId, sellerB, "50.00"));
        DiscountCode discountCode = mock(DiscountCode.class);
        when(discountCode.getCode()).thenReturn("SAVE");
        when(cartRepository.findByBuyerIdAndStatus(buyerId, CartStatus.ACTIVE)).thenReturn(Optional.of(cart));
        when(cartItemRepository.findAllByCartId(cartId)).thenReturn(cartItems);
        when(promotionService.resolveForCheckout("SAVE", new BigDecimal("150.00"))).thenReturn(discountCode);
        when(promotionService.calculateDiscountAmount(discountCode, new BigDecimal("150.00")))
                .thenReturn(new BigDecimal("15.00"));
        when(orderRepository.existsByOrderNumber(anyString())).thenReturn(false);
        when(orderRepository.save(any(Order.class))).thenAnswer(invocation -> {
            Order order = invocation.getArgument(0);
            order.setId(UUID.randomUUID());
            return order;
        });

        List<OrderResponse> orders = checkoutService.checkout(
                buyerId, request(PaymentMethod.COD, "SAVE"));

        assertThat(orders).hasSize(2);
        assertThat(orders).extracting(OrderResponse::sellerId).containsExactly(sellerA, sellerB);
        assertThat(orders.get(0).items()).hasSize(2);
        assertThat(orders.get(1).items()).hasSize(1);
        assertThat(orders.get(0).subtotal()).isEqualByComparingTo("100.00");
        assertThat(orders.get(1).subtotal()).isEqualByComparingTo("50.00");
        assertThat(orders.get(0).discount()).isEqualByComparingTo("10.00");
        assertThat(orders.get(1).discount()).isEqualByComparingTo("5.00");
        assertThat(orders).allSatisfy(order -> {
            assertThat(order.status()).isEqualTo(OrderStatus.PENDING.name());
            assertThat(order.discountCode()).isEqualTo("SAVE");
        });
        assertThat(orders.stream().map(OrderResponse::totalAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add)).isEqualByComparingTo("135.00");
        assertThat(cart.getStatus()).isEqualTo(CartStatus.CONVERTED);
        verify(cartRepository).save(cart);
        verify(orderRepository, times(2)).save(any(Order.class));
        verify(orderItemRepository, times(2)).saveAll(any());
        verify(eventPublisher, times(2)).publishEvent(any(OrderCreatedEvent.class));
        ArgumentCaptor<SystemEvent> eventCaptor = ArgumentCaptor.forClass(SystemEvent.class);
        verify(eventPublisher).publishEvent(eventCaptor.capture());
        assertThat(eventCaptor.getValue().eventId()).isEqualTo("CheckoutStarted");
        verify(promotionService).registerUsage(discountCode);
    }

    @Test
    @DisplayName("Mixed-seller COD checkout without a voucher creates all seller orders")
    void checkout_mixedSellersWithoutVoucher_createsOrdersWithZeroDiscount() {
        UUID buyerId = UUID.randomUUID();
        UUID cartId = UUID.randomUUID();
        Cart cart = activeCart(buyerId, cartId);
        when(cartRepository.findByBuyerIdAndStatus(buyerId, CartStatus.ACTIVE)).thenReturn(Optional.of(cart));
        when(cartItemRepository.findAllByCartId(cartId)).thenReturn(List.of(
                item(cartId, UUID.randomUUID(), "25.00"),
                item(cartId, UUID.randomUUID(), "50.00")));
        when(orderRepository.existsByOrderNumber(anyString())).thenReturn(false);
        when(orderRepository.save(any(Order.class))).thenAnswer(invocation -> {
            Order order = invocation.getArgument(0);
            order.setId(UUID.randomUUID());
            return order;
        });

        List<OrderResponse> orders = checkoutService.checkout(
                buyerId, request(PaymentMethod.COD, null));

        assertThat(orders).hasSize(2);
        assertThat(orders).allSatisfy(order -> assertThat(order.discount()).isEqualByComparingTo("0.00"));
        assertThat(cart.getStatus()).isEqualTo(CartStatus.CONVERTED);
        verify(promotionService, never()).registerUsage(any());
        verify(eventPublisher, times(2)).publishEvent(any(OrderCreatedEvent.class));
    }

    @Test
    @DisplayName("Mixed-seller checkout rejects VNPAY before creating any order")
    void checkout_mixedSellersWithVnpay_rejectsWithoutCreatingOrders() {
        UUID buyerId = UUID.randomUUID();
        UUID cartId = UUID.randomUUID();
        Cart cart = activeCart(buyerId, cartId);
        when(cartRepository.findByBuyerIdAndStatus(buyerId, CartStatus.ACTIVE)).thenReturn(Optional.of(cart));
        when(cartItemRepository.findAllByCartId(cartId)).thenReturn(List.of(
                item(cartId, UUID.randomUUID(), "10.00"),
                item(cartId, UUID.randomUUID(), "20.00")));

        assertThatThrownBy(() -> checkoutService.checkout(
                buyerId, request(PaymentMethod.MOCK, null)))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("chỉ hỗ trợ thanh toán COD");

        verify(orderRepository, never()).save(any(Order.class));
        verify(cartRepository, never()).save(any(Cart.class));
        verify(eventPublisher, never()).publishEvent(any());
    }

    @Test
    @DisplayName("Selected-item checkout leaves unchecked items in the active cart")
    void checkout_selectedItems_keepsUncheckedItemsInCart() {
        UUID buyerId = UUID.randomUUID();
        UUID cartId = UUID.randomUUID();
        UUID sellerId = UUID.randomUUID();
        Cart cart = activeCart(buyerId, cartId);
        CartItem selected = item(cartId, sellerId, "25.00");
        selected.setId(UUID.randomUUID());
        CartItem unchecked = item(cartId, sellerId, "50.00");
        unchecked.setId(UUID.randomUUID());
        when(cartRepository.findByBuyerIdAndStatus(buyerId, CartStatus.ACTIVE)).thenReturn(Optional.of(cart));
        when(cartItemRepository.findAllByCartId(cartId)).thenReturn(List.of(selected, unchecked));
        when(orderRepository.existsByOrderNumber(anyString())).thenReturn(false);
        when(orderRepository.save(any(Order.class))).thenAnswer(invocation -> {
            Order order = invocation.getArgument(0);
            order.setId(UUID.randomUUID());
            return order;
        });

        List<OrderResponse> orders = checkoutService.checkout(
                buyerId, request(PaymentMethod.COD, null, List.of(selected.getId())));

        assertThat(orders).hasSize(1);
        assertThat(orders.get(0).items()).hasSize(1);
        assertThat(orders.get(0).subtotal()).isEqualByComparingTo("25.00");
        assertThat(cart.getStatus()).isEqualTo(CartStatus.ACTIVE);
        assertThat(cart.getSubtotal()).isEqualByComparingTo("50.00");
        verify(cartItemRepository).deleteAll(List.of(selected));
        verify(cartRepository).save(cart);
    }

    @Test
    @DisplayName("Selected-item checkout rejects an empty selection")
    void checkout_emptySelection_rejectsWithoutCreatingOrders() {
        UUID buyerId = UUID.randomUUID();
        UUID cartId = UUID.randomUUID();
        Cart cart = activeCart(buyerId, cartId);
        when(cartRepository.findByBuyerIdAndStatus(buyerId, CartStatus.ACTIVE)).thenReturn(Optional.of(cart));
        when(cartItemRepository.findAllByCartId(cartId)).thenReturn(List.of(
                item(cartId, UUID.randomUUID(), "25.00")));

        assertThatThrownBy(() -> checkoutService.checkout(
                buyerId, request(PaymentMethod.COD, null, List.of())))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("chọn ít nhất một sản phẩm");
        verify(orderRepository, never()).save(any(Order.class));
        verify(cartRepository, never()).save(any(Cart.class));
    }

    @Test
    @DisplayName("Proportional discount rounding stays within seller subtotals and preserves the cart discount")
    void checkout_mixedSellers_allocatesRemainderByLargestFraction() {
        UUID buyerId = UUID.randomUUID();
        UUID cartId = UUID.randomUUID();
        UUID sellerA = UUID.randomUUID();
        UUID sellerB = UUID.randomUUID();
        UUID sellerC = UUID.randomUUID();
        Cart cart = activeCart(buyerId, cartId);
        DiscountCode discountCode = mock(DiscountCode.class);
        when(cartRepository.findByBuyerIdAndStatus(buyerId, CartStatus.ACTIVE)).thenReturn(Optional.of(cart));
        when(cartItemRepository.findAllByCartId(cartId)).thenReturn(List.of(
                item(cartId, sellerA, "0.01"),
                item(cartId, sellerB, "0.01"),
                item(cartId, sellerC, "0.01")));
        when(discountCode.getCode()).thenReturn("SAVE");
        when(promotionService.resolveForCheckout("SAVE", new BigDecimal("0.03"))).thenReturn(discountCode);
        when(promotionService.calculateDiscountAmount(discountCode, new BigDecimal("0.03")))
                .thenReturn(new BigDecimal("0.02"));
        when(orderRepository.existsByOrderNumber(anyString())).thenReturn(false);
        when(orderRepository.save(any(Order.class))).thenAnswer(invocation -> {
            Order order = invocation.getArgument(0);
            order.setId(UUID.randomUUID());
            return order;
        });

        List<OrderResponse> orders = checkoutService.checkout(
                buyerId, request(PaymentMethod.COD, "SAVE"));

        assertThat(orders).hasSize(3);
        assertThat(orders.stream().map(OrderResponse::discount)
                .reduce(BigDecimal.ZERO, BigDecimal::add)).isEqualByComparingTo("0.02");
        assertThat(orders).allSatisfy(order -> assertThat(order.discount()).isBetween(
                BigDecimal.ZERO.setScale(2), new BigDecimal("0.01")));
    }

    private Cart activeCart(UUID buyerId, UUID cartId) {
        Cart cart = Cart.builder()
                .buyerId(buyerId)
                .status(CartStatus.ACTIVE)
                .subtotal(BigDecimal.ZERO.setScale(2))
                .build();
        cart.setId(cartId);
        return cart;
    }

    private CartItem item(UUID cartId, UUID sellerId, String unitPrice) {
        return CartItem.builder()
                .cartId(cartId)
                .productId(UUID.randomUUID())
                .sellerId(sellerId)
                .quantity(1)
                .unitPrice(new BigDecimal(unitPrice))
                .build();
    }

    private CheckoutRequest request(PaymentMethod paymentMethod, String discountCode) {
        return request(paymentMethod, discountCode, null);
    }

    private CheckoutRequest request(PaymentMethod paymentMethod, String discountCode, List<UUID> cartItemIds) {
        return new CheckoutRequest("Buyer", "0901234567", "Ha Noi", paymentMethod, discountCode, cartItemIds);
    }
}
