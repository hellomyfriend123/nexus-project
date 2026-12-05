package com.nexus.commerce.service.impl;

import com.nexus.common.event.OrderCreatedEvent;
import com.nexus.common.exception.BusinessException;
import com.nexus.commerce.dto.internal.CreateAuctionOrderCommand;
import com.nexus.commerce.entity.Order;
import com.nexus.commerce.entity.OrderItem;
import com.nexus.commerce.enums.OrderType;
import com.nexus.commerce.repository.OrderItemRepository;
import com.nexus.commerce.repository.OrderRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;

import java.math.BigDecimal;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AuctionOrderServiceImplTest {

    @Mock
    private OrderRepository orderRepository;

    @Mock
    private OrderItemRepository orderItemRepository;

    @Mock
    private ApplicationEventPublisher eventPublisher;

    @InjectMocks
    private AuctionOrderServiceImpl auctionOrderService;

    @Test
    void createBuildsAuctionOrderAndItemForWinner() {
        UUID auctionId = UUID.randomUUID();
        UUID orderId = UUID.randomUUID();
        CreateAuctionOrderCommand command = command(auctionId, "Some street");
        when(orderRepository.findByAuctionId(auctionId)).thenReturn(Optional.empty());
        when(orderRepository.save(any(Order.class))).thenAnswer(invocation -> {
            Order order = invocation.getArgument(0);
            order.setId(orderId);
            return order;
        });

        assertThat(auctionOrderService.create(command)).isEqualTo(orderId);

        ArgumentCaptor<Order> orderCaptor = ArgumentCaptor.forClass(Order.class);
        verify(orderRepository).save(orderCaptor.capture());
        Order order = orderCaptor.getValue();
        assertThat(order.getAuctionId()).isEqualTo(auctionId);
        assertThat(order.getOrderType()).isEqualTo(OrderType.AUCTION);
        assertThat(order.getTotalAmount()).isEqualByComparingTo("250.00");
        assertThat(order.getShippingAddress()).isEqualTo("Some street");

        ArgumentCaptor<OrderItem> itemCaptor = ArgumentCaptor.forClass(OrderItem.class);
        verify(orderItemRepository).save(itemCaptor.capture());
        assertThat(itemCaptor.getValue().getProductId()).isEqualTo(command.productId());
        assertThat(itemCaptor.getValue().getQuantity()).isEqualTo(1);
        assertThat(itemCaptor.getValue().getUnitPrice()).isEqualByComparingTo("250.00");
        verify(eventPublisher).publishEvent(any(OrderCreatedEvent.class));
    }

    @Test
    void createReturnsExistingOrderWhenRetried() {
        UUID auctionId = UUID.randomUUID();
        UUID orderId = UUID.randomUUID();
        Order existing = Order.builder().build();
        existing.setId(orderId);
        when(orderRepository.findByAuctionId(auctionId)).thenReturn(Optional.of(existing));

        assertThat(auctionOrderService.create(command(auctionId, "Some street"))).isEqualTo(orderId);

        verify(orderRepository, never()).save(any(Order.class));
        verify(orderItemRepository, never()).save(any(OrderItem.class));
        verify(eventPublisher, never()).publishEvent(any());
    }

    @Test
    void createRejectsMissingShippingAddress() {
        CreateAuctionOrderCommand command = command(UUID.randomUUID(), "  ");

        assertThatThrownBy(() -> auctionOrderService.create(command))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("địa chỉ giao hàng");

        verify(orderRepository, never()).save(any(Order.class));
    }

    private CreateAuctionOrderCommand command(UUID auctionId, String address) {
        return new CreateAuctionOrderCommand(
                auctionId,
                UUID.randomUUID(),
                UUID.randomUUID(),
                UUID.randomUUID(),
                "Product",
                new BigDecimal("250.00"),
                address,
                "Buyer",
                "0900000000",
                UUID.randomUUID(),
                "SKU-001");
    }
}
