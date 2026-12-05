/** @typedef {import('./faqData.mjs').FAQItem} FAQItem */
/** @typedef {import('./faqData.mjs').FAQRole} FAQRole */
/** @typedef {{type: 'answer', faq: FAQItem, relatedFaqs: FAQItem[]} | {type: 'clarify' | 'no-match', faqs: FAQItem[]}} FAQSearchResult */

const STOP_WORDS = new Set([
  'cach', 'lam', 'sao', 'de', 'the', 'nao', 'toi', 'cho', 'cua', 'tren',
  'o', 'gi', 'la', 'voi', 'mot', 'hai', 've', 'xin', 'huong', 'dan',
  'nexus', 'theo', 'duoc', 'hay',
]);

/**
 * @param {string} value
 */
export function normalizeFAQQuery(value) {
  return value
    .toLocaleLowerCase('vi')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/đ/g, 'd')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

/**
 * @param {FAQItem[]} items
 * @param {FAQRole[]} roles
 */
export function getQuickQuestionGroups(items, roles) {
  const groups = [];
  for (const role of ['BUYER', 'SELLER']) {
    if (!roles.includes(role)) continue;
    const roleItems = items.filter(item =>
      item.quickQuestion
      && item.roles.includes(role)
      && (item.category === role || (item.category === 'AUCTION' && item.roles.length === 1)),
    );
    if (roleItems.length) groups.push({ id: role, title: role === 'BUYER' ? 'Người mua' : 'Người bán', items: roleItems });
  }
  const sharedAuctions = items.filter(item =>
    item.quickQuestion
    && item.category === 'AUCTION'
    && item.roles.includes('BUYER')
    && item.roles.includes('SELLER')
    && roles.some(role => item.roles.includes(role)),
  );
  if (sharedAuctions.length) groups.push({ id: 'AUCTION', title: 'Đấu giá', items: sharedAuctions });
  return groups;
}

/**
 * @param {string} query
 * @param {FAQItem} item
 * @param {string[]} queryTerms
 */
function scoreFAQItem(query, item, queryTerms) {
  const fields = [item.question, ...item.keywords, ...item.aliases]
    .map(normalizeFAQQuery)
    .filter(Boolean);
  if (fields.includes(query)) return 1000;

  const fieldTerms = new Set(fields.flatMap(field => field.split(' ')));
  const matchedTerms = queryTerms.filter(term => fieldTerms.has(term));
  if (!matchedTerms.length) return 0;
  return Math.round((matchedTerms.length / queryTerms.length) * 40);
}

/**
 * Resolve only exact/defined FAQ phrases as answers; fuzzy common terms return choices.
 * @param {string} query
 * @param {FAQItem[]} items
 * @param {FAQRole[]} roles
 * @returns {FAQSearchResult}
 */
export function searchFAQ(query, items, roles) {
  const normalized = normalizeFAQQuery(query);
  const terms = normalized.split(' ').filter(term => term && !STOP_WORDS.has(term));
  const fallback = items.filter(item =>
    item.quickQuestion && roles.some(role => item.roles.includes(role)),
  ).slice(0, 4);

  if (!normalized || !terms.length) return { type: 'no-match', faqs: fallback };

  const ranked = items
    .filter(item => roles.some(role => item.roles.includes(role)))
    .map((item, index) => ({ item, index, score: scoreFAQItem(normalized, item, terms) }))
    .filter(result => result.score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index);

  if (ranked[0]?.score === 1000) {
    const exact = ranked.filter(result => result.score === 1000).map(result => result.item);
    const faq = exact[0];
    if (exact.length === 1 && faq) {
      const byId = new Map(items.map(item => [item.id, item]));
      const relatedFaqs = (faq.relatedQuestions ?? []).flatMap(id => {
        const related = byId.get(id);
        return related && roles.some(role => related.roles.includes(role)) ? [related] : [];
      });
      return {
        type: 'answer',
        faq,
        relatedFaqs,
      };
    }
    return { type: 'clarify', faqs: exact.slice(0, 4) };
  }

  const top = ranked[0]?.score ?? 0;
  const closeMatches = ranked
    .filter(result => result.score >= Math.max(20, top - 10))
    .map(result => result.item)
    .slice(0, 4);
  if (top >= 30 && closeMatches.length > 1) {
    return { type: 'clarify', faqs: closeMatches };
  }
  return { type: 'no-match', faqs: fallback };
}
