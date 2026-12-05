/** Shared seller suggestions. Existing custom names and product option IDs are preserved. */
export interface SupportedAttribute {
  code: string;
  label: string;
  aliases: readonly string[];
  valuesPlaceholder: string;
  valuePlaceholder: string;
}
export const SUPPORTED_ATTRIBUTES: readonly SupportedAttribute[] = [
  { code: 'color', label: 'Màu sắc', aliases: ['Color', 'Colour', 'Màu'], valuesPlaceholder: 'VD: Đen, Trắng, Xanh navy', valuePlaceholder: 'VD: Đen' },
  { code: 'size', label: 'Kích thước', aliases: ['Size', 'Kích cỡ', 'Cỡ'], valuesPlaceholder: 'VD: S, M, L, XL', valuePlaceholder: 'VD: L' },
  { code: 'height', label: 'Chiều cao', aliases: ['Height'], valuesPlaceholder: 'VD: 100 cm, 120 cm', valuePlaceholder: 'VD: 120 cm' },
  { code: 'length', label: 'Độ dài', aliases: ['Length', 'Chiều dài'], valuesPlaceholder: 'VD: 1 m, 2 m, 3 m', valuePlaceholder: 'VD: 2 m' },
  { code: 'width', label: 'Chiều rộng', aliases: ['Width', 'Độ rộng'], valuesPlaceholder: 'VD: 60 cm, 80 cm', valuePlaceholder: 'VD: 80 cm' },
  { code: 'material', label: 'Chất liệu', aliases: ['Material'], valuesPlaceholder: 'VD: Cotton, Linen', valuePlaceholder: 'VD: Cotton' },
];
const normalize = (value: string) => value.trim().toLocaleLowerCase('vi-VN').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/\s+/g, ' ');
export function findSupportedAttribute(name: string): SupportedAttribute | undefined {
  const normalized = normalize(name);
  return SUPPORTED_ATTRIBUTES.find(definition => [definition.label, ...definition.aliases].some(alias => normalize(alias) === normalized));
}
