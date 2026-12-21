import type { ServiceCategory, ServiceItem } from './serviceMarketplaceApi';
export type SearchItem = ServiceItem & {categoryName: string};
const normalize = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const aliases: Record<string, string[]> = { ac: ['air conditioner', 'air conditioning'], electrician: ['electric', 'electrical', 'wiring'], plumber: ['plumbing', 'tap', 'pipe'], salon: ['beauty', 'haircut'], fridge: ['refrigerator'], tv: ['television'] };
function variants(word: string) {
  return [word, ...(aliases[word] || []), ...Object.entries(aliases).filter(([, values]) => values.includes(word)).map(([key]) => key)];
}
export function searchScore(item: SearchItem, query: string): number {
  const q = normalize(query); if (!q) return 1;
  const name = normalize(item.name), category = normalize(item.categoryName), description = normalize(item.description || '');
  const terms = q.split(' ');
  const fields = `${name} ${category} ${description}`;
  if (!terms.every(term => variants(term).some(v => fields.includes(v)))) return 0;
  if (name === q) return 100;
  if (name.startsWith(q)) return 90;
  if (name.includes(q)) return 80;
  if (category.startsWith(q)) return 70;
  if (category.includes(q)) return 60;
  return 30 + terms.filter(term => name.includes(term)).length;
}
export function searchItems(items: SearchItem[], query: string): SearchItem[] {
  return items.map(item => ({item, score: searchScore(item, query)})).filter(row => row.score > 0).sort((a,b) => b.score - a.score).map(row => row.item);
}
export function searchCategories(categories: ServiceCategory[], query: string) {
  const q = normalize(query);
  return q ? categories.filter(category => normalize(category.name).includes(q) || q.split(' ').every(term => variants(term).some(v => normalize(category.name).includes(v)))).slice(0, 4) : [];
}

export function coveredCategories(categories: ServiceCategory[], selected: boolean, ids: Set<string> | null) {
  if (!selected) return categories;
  if (!ids) return [];
  return categories.map(category => ({...category, items: category.items.filter(item => ids.has(item.id))})).filter(category => category.items.length > 0);
}
