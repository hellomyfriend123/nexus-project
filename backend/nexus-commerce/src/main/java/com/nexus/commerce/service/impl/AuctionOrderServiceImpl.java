package com.nexus.commerce.service.impl;

import com.nexus.common.event.OrderCreatedEvent;
import com.nexus.common.exception.BusinessException;
import com.nexus.commerce.dto.internal.CreateAuctionOrderCommand;
import com.nexus.commerce.entity.Order;
import com.nexus.commerce.entity.OrderItem;
import com.nexus.commerce.enums.OrderStatus;
import com.nexus.commerce.enums.OrderType;
import com.nexus.commerce.repository.OrderItemRepository;
import com.nexus.commerce.repository.OrderRepository;
import com.nexus.commerce.service.AuctionOrderService;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AuctionOrderServiceImpl implements AuctionOrderService {

    private final OrderRepository orderRepository;
    private final OrderItemRepository orderItemRepository;
    private final ApplicationEventPublisher eventPublisher;

    @Override
    @Transactional
    public UUID create(CreateAuctionOrderCommand command) {
        validate(command);

        return orderRepository.findByAuctionId(command.auctionId())
                .map(Order::getId)
                .orElseGet(() -> createOrder(command));
    }

    private UUID createOrder(CreateAuctionOrderCommand command) {
        String orderNumber = "ORD-AUC-" + command.auctionId().toString().replace("-", "");
        Order order = Order.builder()
                .orderNumber(orderNumber)
                .auctionId(command.auctionId())
                .buyerId(command.buyerId())
                .sellerId(command.sellerId())
                .orderType(OrderType.AUCTION)
                .status(OrderStatus.PENDING)
                .subtotal(command.finalPrice())
                .discount(BigDecimal.ZERO)
                .shippingFee(BigDecimal.ZERO)
                .totalAmount(command.finalPrice())
                .shippingAddress(command.shippingAddress().trim())
                .receiverName(command.receiverName())
                .receiverPhone(command.receiverPhone())
                .build();
        Order savedOrder = orderRepository.save(order);

        orderItemRepository.save(OrderItem.builder()
                .orderId(savedOrder.getId())
                .productId(command.productId())
                .skuId(command.skuId())
                .skuCodeSnapshot(command.skuCode())
                .sellerId(command.sellerId())
                .productNameSnapshot(command.productName())
                .quantity(1)
                .unitPrice(command.finalPrice())
                .subtotal(command.finalPrice())
                .build());

        eventPublisher.publishEvent(new OrderCreatedEvent(
                command.buyerId(), command.sellerId(), savedOrder.getId(), savedOrder.getOrderNumber()));
        return savedOrder.getId();
    }

    private void validate(CreateAuctionOrderCommand command) {
        if (command == null || command.auctionId() == null || command.buyerId() == null
                || command.sellerId() == null || command.productId() == null) {
            throw new BusinessException("Thiếu thông tin bắt buộc để tạo đơn đấu giá");
        }
        if (command.finalPrice() == null || command.finalPrice().signum() <= 0) {
            throw new BusinessException("Giá chốt đấu giá phải lớn hơn 0");
        }
        if (command.productName() == null || command.productName().isBlank()) {
            throw new BusinessException("Tên sản phẩm không được để trống khi tạo đơn đấu giá");
        }
        if (command.shippingAddress() == null || command.shippingAddress().isBlank()) {
            throw new BusinessException("Buyer cần cập nhật địa chỉ giao hàng trước khi tạo đơn đấu giá");
        }
    }
}
