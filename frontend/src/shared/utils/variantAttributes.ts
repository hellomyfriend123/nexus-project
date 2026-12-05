export interface VariantAttribute { optionId: string; optionName: string; valueId: string; value: string; colorHex?: string | null }
export const attributeKey = (attributes: VariantAttribute[]) => attributes.map(a => a.optionId + ':' + a.valueId).sort().join('|');
export const variantLabel = (attributes: VariantAttribute[]) => attributes.map(a => a.value).join(' / ');
export const normalizeOption = (value: string) => value.trim().normalize('NFC').toLocaleLowerCase('vi-VN');
export function attributesFor(pairs: { name: string; value: string }[], known: VariantAttribute[]): VariantAttribute[] {
  return pairs.map(pair => {
    const option = known.find(a => normalizeOption(a.optionName) === normalizeOption(pair.name));
    const value = known.find(a => a.optionId === option?.optionId && normalizeOption(a.value) === normalizeOption(pair.value));
    const attribute = { optionId: option?.optionId ?? crypto.randomUUID(), optionName: option?.optionName ?? pair.name.trim(), valueId: value?.valueId ?? crypto.randomUUID(), value: value?.value ?? pair.value.trim(), ...(value?.colorHex ? { colorHex: value.colorHex } : {}) };
    known.push(attribute); return attribute;
  });
}
