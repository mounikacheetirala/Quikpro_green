import { useId, useState } from 'react';
import { Search, X } from 'lucide-react';
import type { ServiceCategory } from '../../services/serviceMarketplaceApi';
import { searchCategories, searchItems, type SearchItem } from '../../services/serviceSearch';
import '../../styles/service-search.css';
export function ServiceSearchBox({query, onChange, items, categories = [], onService, onCategory, placeholder = 'Search cleaning, AC repair, salon…', className = 'uc-search'}: {
  query: string; onChange: (value: string) => void; items: SearchItem[]; categories?: ServiceCategory[];
  onService: (item: SearchItem) => void; onCategory?: (id: string) => void; placeholder?: string; className?: string;
}) {
  const id = useId(); const [open, setOpen] = useState(false); const [active, setActive] = useState(-1);
  const suggestions = query.trim() ? [
    ...searchItems(items, query).slice(0, 7).map(item => ({key: `item:${item.id}`, title: item.name, detail: item.categoryName, choose: () => onService(item)})),
    ...searchCategories(categories, query).map(category => ({key: `category:${category.id}`, title: category.name, detail: 'Category', choose: () => onCategory?.(category.id)}))
  ] : [];
  const expanded = open && Boolean(query.trim());
  function choose(index: number) { if (suggestions[index]) {suggestions[index].choose(); setOpen(false); setActive(-1);} }
  return <div className="uc-search-shell" onBlur={e => {if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);}}>
    <div className={className}><Search size={20}/><input value={query} onFocus={() => setOpen(true)} onChange={e => {onChange(e.target.value); setOpen(true); setActive(-1);}} placeholder={placeholder} aria-label="Search services" role="combobox" autoComplete="off" aria-autocomplete="list" aria-expanded={expanded} aria-controls={expanded ? id : undefined} aria-activedescendant={expanded && active >= 0 && suggestions[active] ? `${id}-${active}` : undefined} onKeyDown={e => {
      if (e.key === 'ArrowDown' && suggestions.length) {e.preventDefault();setOpen(true);setActive(i => (i+1)%suggestions.length);}
      else if (e.key === 'ArrowUp' && suggestions.length) {e.preventDefault();setOpen(true);setActive(i => i <= 0 ? suggestions.length-1 : i-1);}
      else if (e.key === 'Enter') {e.preventDefault(); if (expanded && active >= 0) choose(active); else setOpen(false);}
      else if (e.key === 'Escape') {setOpen(false);setActive(-1);}
    }}/>{query && <button className="uc-search-clear" type="button" aria-label="Clear search" onClick={() => {onChange('');setActive(-1);setOpen(false);}}><X size={17}/></button>}</div>
    {expanded && <div className="uc-search-suggestions" id={id} role="listbox" aria-label="Suggested services">{suggestions.length ? suggestions.map((suggestion, i) => <div id={`${id}-${i}`} key={suggestion.key} role="option" aria-selected={i === active} className={i === active ? 'active' : ''} onMouseDown={e => e.preventDefault()} onClick={() => choose(i)}><strong>{suggestion.title}</strong><small>{suggestion.detail}</small></div>) : <p>No matching recommendations.</p>}</div>}
  </div>;
}
