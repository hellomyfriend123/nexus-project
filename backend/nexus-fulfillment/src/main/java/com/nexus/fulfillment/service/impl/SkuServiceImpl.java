package com.nexus.fulfillment.service.impl;

import com.nexus.common.api.PageResponse;
import com.nexus.common.exception.BusinessException;
import com.nexus.common.exception.ForbiddenOperationException;
import com.nexus.common.exception.ResourceNotFoundException;
import com.nexus.fulfillment.dto.common.PublicProductSkuResponse;
import com.nexus.fulfillment.dto.common.SkuResponse;
import com.nexus.fulfillment.dto.seller.CreateSkuRequest;
import com.nexus.fulfillment.entity.Inventory;
import com.nexus.fulfillment.entity.Sku;
import com.nexus.fulfillment.entity.Warehouse;
import com.nexus.fulfillment.enums.InventoryStatus;
import com.nexus.fulfillment.enums.WarehouseStatus;
import com.nexus.fulfillment.mapper.SkuMapper;
import com.nexus.fulfillment.repository.InventoryRepository;
import com.nexus.fulfillment.repository.SkuRepository;
import com.nexus.fulfillment.repository.WarehouseRepository;
import com.nexus.fulfillment.service.SkuService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;

/** SKU — phục vụ FR-05 (tạo product kèm SKU + tồn kho ban đầu) và FR-13. */
@Service
@RequiredArgsConstructor
public class SkuServiceImpl implements SkuService {

    /** Ngưỡng cảnh báo sắp hết hàng — dùng chung quy tắc với FR-14. */
    private static final int LOW_STOCK_THRESHOLD = 5;

    /** Tiền tố mã SKU do hệ thống sinh: SKU-001, SKU-002, … */
    private static final String SKU_CODE_PREFIX = "SKU";

    private final jakarta.persistence.EntityManager entityManager;
    private final com.nexus.fulfillment.service.SkuProductAccess products;
    private final SkuRepository skuRepository;
    private final com.nexus.fulfillment.service.SkuDeletionGuard deletionGuard;
    private final InventoryRepository inventoryRepository;
    private final WarehouseRepository warehouseRepository;

    @Override
    @Transactional
    public SkuResponse create(UUID sellerId, CreateSkuRequest request) {
        if (request.costPrice() != null && request.price() != null
                && request.costPrice().compareTo(request.price()) > 0) {
            throw new BusinessException("Không được phép bán lỗ: Giá bán SKU (" + request.price()
                    + ") không được thấp hơn Giá gốc (" + request.costPrice() + ")");
        }

        products.lockOwnedProduct(sellerId, request.productId());
        var attributes = validateAttributes(request.productId(), null, request.attributes());
        Sku sku = Sku.builder()
                .productId(request.productId())
                .sellerId(sellerId)
                .skuCode(generateSkuCode())
                .name(attributes.isEmpty() ? request.name() : attributeName(attributes))
                .attributes(attributes)
                .costPrice(request.costPrice())
                .price(request.price())
                .build();
        synchronizeColors(sku.getProductId(), sku.getAttributes());
        Sku saved = skuRepository.save(sku);

        // Tạo ngay bản ghi tồn kho ở kho mặc định (kho ACTIVE đầu tiên theo mã kho).
        createInitialInventory(saved, request);

        return SkuMapper.toResponse(saved);
    }

    /**
     * Sinh mã SKU kế tiếp dạng {@code SKU-001}, {@code SKU-002}, …
     * <p>
     * Seller <b>không nhập</b> mã này nữa — hệ thống cấp mã, FE chỉ hiển thị lại
     * {@code SkuResponse.skuCode}. Số kế tiếp lấy từ mã lớn nhất đang có trong DB nên đúng cả sau khi
     * khởi động lại và sau khi có bản ghi bị xoá. Unique index {@code ux_skus_sku_code} là lớp bảo vệ
     * cuối nếu hai request song song cùng ra một số.
     */
    private String generateSkuCode() {
        int maxNumber = skuRepository.findSkuCodesStartingWith(SKU_CODE_PREFIX + "-").stream()
                .mapToInt(code -> SequentialCodeGenerator.numberOf(SKU_CODE_PREFIX, code))
                .max()
                .orElse(0);
        return SequentialCodeGenerator.next(SKU_CODE_PREFIX, maxNumber, skuRepository::existsBySkuCode);
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<SkuResponse> listBySeller(UUID sellerId, Pageable pageable) {
        Page<Sku> page = skuRepository.findAllBySellerId(sellerId, pageable);
        return PageResponse.from(page, SkuMapper::toResponse);
    }

    @Override
    @Transactional
    public SkuResponse update(UUID sellerId, UUID skuId, String name, BigDecimal costPrice, BigDecimal price) {
        return update(sellerId, skuId, name, costPrice, price, null);
    }

    @Override @Transactional
    public SkuResponse update(UUID sellerId, UUID skuId, String name, BigDecimal costPrice, BigDecimal price, java.util.List<com.nexus.fulfillment.dto.common.VariantAttribute> attributes) {
        Sku sku = skuRepository.findById(skuId).filter(item -> item.getDeletedAt() == null)
                .orElseThrow(() -> new ResourceNotFoundException("SKU", skuId));
        if (!sku.getSellerId().equals(sellerId)) {
            throw new ForbiddenOperationException("Bạn không có quyền chỉnh sửa SKU này");
        }
        products.lockOwnedProduct(sellerId, sku.getProductId());
        entityManager.refresh(sku);
        if (attributes != null) {
            var checked = validateAttributes(sku.getProductId(), skuId, attributes);
            if (!checked.isEmpty() && sku.getAttributes() != null && !sku.getAttributes().isEmpty() && !sameCombination(sku.getAttributes(), checked)) throw new BusinessException("Không thay đổi tổ hợp của SKU đã có; hãy tạo SKU mới");
            sku.setAttributes(checked);
        }
        if (name != null && !name.isBlank()) {
            sku.setName(name.trim());
        }
        if (costPrice != null && costPrice.compareTo(BigDecimal.ZERO) >= 0) {
            sku.setCostPrice(costPrice);
        }
        if (price != null && price.compareTo(BigDecimal.ZERO) > 0) {
            sku.setPrice(price);
        }
        if (sku.getCostPrice() != null && sku.getPrice() != null
                && sku.getCostPrice().compareTo(sku.getPrice()) > 0) {
            throw new BusinessException("Không được phép bán lỗ: Giá bán SKU (" + sku.getPrice()
                    + ") không được thấp hơn Giá gốc (" + sku.getCostPrice() + ")");
        }
        if (sku.getAttributes() != null && !sku.getAttributes().isEmpty()) sku.setName(attributeName(sku.getAttributes()));
        synchronizeColors(sku.getProductId(), sku.getAttributes());
        return SkuMapper.toResponse(skuRepository.save(sku));
    }

    /**
     * Tồn kho ban đầu. Nếu kho mặc định chưa tồn tại (chưa seed kho nào) thì chỉ ghi log nghiệp vụ
     * và bỏ qua — SKU vẫn được tạo, Admin bổ sung kho rồi thêm tồn qua FR-14.
     * Nếu đã có bản ghi tồn cho cặp (sku, kho) thì cộng dồn thay vì tạo trùng (unique sku_id + warehouse_id).
     */
    private void createInitialInventory(Sku sku, CreateSkuRequest request) {
        Optional<Warehouse> defaultWarehouse = warehouseRepository.findFirstByStatusOrderByCodeAsc(WarehouseStatus.ACTIVE);
        if (defaultWarehouse.isEmpty()) {
            return;
        }
        UUID warehouseId = defaultWarehouse.get().getId();

        int totalQuantity = request.initialTotalQuantity() == null ? 0 : request.initialTotalQuantity();
        int availableQuantity = request.initialAvailableQuantity() == null ? 0 : request.initialAvailableQuantity();
        if (availableQuantity > totalQuantity) {
            throw new BusinessException("Tồn khả dụng ban đầu (" + availableQuantity
                    + ") không được lớn hơn tồn tổng (" + totalQuantity + ")");
        }

        Optional<Inventory> existing = inventoryRepository.findBySkuIdAndWarehouseId(sku.getId(), warehouseId);
        Inventory inventory = existing.orElseGet(() -> Inventory.builder()
                .sku(sku)
                .warehouseId(warehouseId)
                .totalQuantity(0)
                .availableQuantity(0)
                .build());

        int newTotal = nvl(inventory.getTotalQuantity()) + totalQuantity;
        int newAvailable = nvl(inventory.getAvailableQuantity()) + availableQuantity;

        inventory.setTotalQuantity(newTotal);
        inventory.setAvailableQuantity(newAvailable);
        inventory.setStatus(resolveStatus(newAvailable));
        inventoryRepository.save(inventory);
    }

    private int nvl(Integer value) {
        return value == null ? 0 : value;
    }

    @Override
    @Transactional(readOnly = true)
    public List<PublicProductSkuResponse> listPublicByProduct(UUID productId) {
        List<Sku> skus = skuRepository.findAllByProductIdOrderByCreatedAtAsc(productId);
        if (skus.isEmpty()) {
            return List.of();
        }
        List<UUID> skuIds = skus.stream().map(Sku::getId).toList();
        Map<UUID, Integer> availableBySku = inventoryRepository.findAllBySku_IdIn(skuIds).stream()
                .collect(Collectors.groupingBy(
                        inv -> inv.getSku().getId(),
                        Collectors.summingInt(inv -> nvl(inv.getAvailableQuantity()))
                ));
        return skus.stream()
                .map(sku -> new PublicProductSkuResponse(
                        sku.getId(),
                        sku.getProductId(),
                        sku.getSkuCode(),
                        sku.getName(),
                        sku.getPrice(),
                        availableBySku.getOrDefault(sku.getId(), 0), sku.getAttributes(), sku.isSellingEnabled()
                ))
                .toList();
    }

    @Override
    @Transactional
    public SkuResponse updateSelling(UUID sellerId, UUID skuId, boolean sellingEnabled) {
        Sku sku = skuRepository.lockById(skuId).orElseThrow(() -> new ResourceNotFoundException("SKU", skuId));
        if (!sellerId.equals(sku.getSellerId())) throw new ForbiddenOperationException("SKU không thuộc người bán này");
        sku.setSellingEnabled(sellingEnabled);
        return SkuMapper.toResponse(skuRepository.save(sku));
    }

    @Override @Transactional
    public void delete(UUID sellerId, UUID skuId) {
        Sku existing = skuRepository.findById(skuId).filter(item -> item.getDeletedAt() == null)
                .orElseThrow(() -> new ResourceNotFoundException("SKU", skuId));
        if (!sellerId.equals(existing.getSellerId())) throw new ForbiddenOperationException("SKU không thuộc người bán này");
        products.lockOwnedProduct(sellerId, existing.getProductId());
        Sku sku = skuRepository.lockById(skuId).orElseThrow(() -> new ResourceNotFoundException("SKU", skuId));
        if (skuRepository.findAllByProductIdOrderByCreatedAtAsc(sku.getProductId()).size() <= 1)
            throw new BusinessException("Đây là phân loại cuối cùng. Hãy dùng Xóa toàn bộ sản phẩm.");
        deletionGuard.verifySkuDeletion(skuId);
        sku.setSellingEnabled(false);
        sku.setDeletedAt(java.time.Instant.now());
        skuRepository.save(sku);
    }

    private static String normalized(String value) { return java.text.Normalizer.normalize(value.trim(), java.text.Normalizer.Form.NFC).toLowerCase(java.util.Locale.ROOT); }
    private static String normalizeColor(String optionName, String raw) {
        if (raw == null || raw.isBlank()) return null;
        String name = java.text.Normalizer.normalize(optionName, java.text.Normalizer.Form.NFD).replaceAll("\\p{M}", "").trim().toLowerCase(java.util.Locale.ROOT);
        if (!java.util.Set.of("color", "colour", "mau sac", "mau").contains(name)) throw new BusinessException("Chỉ thuộc tính màu sắc mới có mã HEX");
        String hex = raw.trim().replaceFirst("^#", "");
        if (hex.matches("[0-9a-fA-F]{3}")) hex = "" + hex.charAt(0) + hex.charAt(0) + hex.charAt(1) + hex.charAt(1) + hex.charAt(2) + hex.charAt(2);
        if (!hex.matches("[0-9a-fA-F]{6}")) throw new BusinessException("Mã màu phải có dạng #RGB hoặc #RRGGBB");
        return "#" + hex.toUpperCase(java.util.Locale.ROOT);
    }
    private static boolean sameCombination(List<com.nexus.fulfillment.dto.common.VariantAttribute> left, List<com.nexus.fulfillment.dto.common.VariantAttribute> right) {
        return left.size() == right.size() && left.stream().allMatch(a -> right.stream().anyMatch(b -> a.optionId().equals(b.optionId()) && a.valueId().equals(b.valueId()) && a.optionName().equals(b.optionName()) && a.value().equals(b.value())));
    }
    private void synchronizeColors(UUID productId, List<com.nexus.fulfillment.dto.common.VariantAttribute> attributes) {
        var colors = new java.util.HashMap<UUID, String>();
        attributes.forEach(a -> { if (a.colorHex() != null) colors.put(a.valueId(), a.colorHex()); });
        if (colors.isEmpty()) return;
        for (var sku : skuRepository.findAllByProductIdOrderByCreatedAtAsc(productId)) {
            if (sku.getAttributes() == null || sku.getAttributes().stream().noneMatch(a -> colors.containsKey(a.valueId()))) continue;
            sku.setAttributes(sku.getAttributes().stream().map(a -> new com.nexus.fulfillment.dto.common.VariantAttribute(a.optionId(), a.optionName(), a.valueId(), a.value(), colors.getOrDefault(a.valueId(), a.colorHex()))).toList());
        }
    }

    private static String attributeName(List<com.nexus.fulfillment.dto.common.VariantAttribute> attributes) { return attributes.stream().map(a -> a.value()).collect(Collectors.joining(" / ")); }
    private List<com.nexus.fulfillment.dto.common.VariantAttribute> validateAttributes(UUID productId, UUID skuId, List<com.nexus.fulfillment.dto.common.VariantAttribute> input) {
        if (input == null || input.isEmpty()) return List.of();
        if (input.size() > 6) throw new BusinessException("Tối đa 6 thuộc tính cho một phân loại");
        var result = new java.util.ArrayList<com.nexus.fulfillment.dto.common.VariantAttribute>();
        var options = new java.util.HashSet<UUID>();
        var names = new java.util.HashSet<String>();
        var valueIds = new java.util.HashSet<UUID>();
        for (var a : input) {
            if (a == null || a.optionId() == null || a.valueId() == null || a.optionName() == null || a.value() == null || a.optionName().isBlank() || a.value().isBlank() || a.optionName().length() > 40 || a.value().length() > 80 || !options.add(a.optionId()) || !valueIds.add(a.valueId()) || !names.add(normalized(a.optionName()))) throw new BusinessException("Thuộc tính không hợp lệ hoặc trùng lặp");
            result.add(new com.nexus.fulfillment.dto.common.VariantAttribute(a.optionId(), a.optionName().trim(), a.valueId(), a.value().trim(), normalizeColor(a.optionName(), a.colorHex())));
        }
        if (attributeName(result).length() > 200) throw new BusinessException("Tên tổ hợp thuộc tính tối đa 200 ký tự");
        var existingColors = new java.util.HashMap<UUID, String>();
        for (var other : skuRepository.findAllByProductIdOrderByCreatedAtAsc(productId)) {
            if (other.getAttributes() == null || other.getAttributes().isEmpty()) continue;
            other.getAttributes().forEach(a -> { if (a.colorHex() != null) existingColors.put(a.valueId(), a.colorHex()); });
            for (var a : result) for (var b : other.getAttributes()) {
                if ((a.optionId().equals(b.optionId()) && !a.optionName().equals(b.optionName())) || (normalized(a.optionName()).equals(normalized(b.optionName())) && !a.optionId().equals(b.optionId())) || (a.valueId().equals(b.valueId()) && (!a.optionId().equals(b.optionId()) || !a.value().equals(b.value()))) || (a.optionId().equals(b.optionId()) && normalized(a.value()).equals(normalized(b.value())) && !a.valueId().equals(b.valueId()))) throw new BusinessException("Mã thuộc tính hoặc giá trị không nhất quán với sản phẩm");
            }
            if (!other.getId().equals(skuId) && other.getAttributes().size() == result.size() && other.getAttributes().stream().allMatch(b -> result.stream().anyMatch(a -> a.optionId().equals(b.optionId()) && a.valueId().equals(b.valueId())))) throw new BusinessException("Tổ hợp phân loại đã tồn tại");
        }
        return result.stream().map(a -> new com.nexus.fulfillment.dto.common.VariantAttribute(a.optionId(), a.optionName(), a.valueId(), a.value(), a.colorHex() != null ? a.colorHex() : existingColors.get(a.valueId()))).toList();
    }

    private InventoryStatus resolveStatus(int availableQuantity) {
        if (availableQuantity <= 0) {
            return InventoryStatus.OUT_OF_STOCK;
        }
        if (availableQuantity <= LOW_STOCK_THRESHOLD) {
            return InventoryStatus.LOW_STOCK;
        }
        return InventoryStatus.IN_STOCK;
    }
}
