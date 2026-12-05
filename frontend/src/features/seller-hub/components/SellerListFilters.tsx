import { useEffect, useRef, useState, type ReactNode } from 'react';
import '../styles/seller-list-filters.css';

interface Props {
  query: string;
  onQueryChange: (value: string) => void;
  searchLabel: string;
  label: string;
  inventory?: boolean;
  children: ReactNode;
}

export default function SellerListFilters({ query, onQueryChange, searchLabel, label, inventory = false, children }: Props) {
  const [search, setSearch] = useState(query);
  const composing = useRef(false);
  useEffect(() => {
    if (!composing.current) setSearch(query);
  }, [query]);

  return (
    <section className={`nx-seller-filters${inventory ? ' nx-seller-filters--inventory' : ''}`} aria-label={label}>
      <label className="nx-seller-filter-search">
        <i className="bi bi-search" aria-hidden="true" />
        <input type="search" aria-label={searchLabel} placeholder={`${searchLabel}…`} value={search}
          onCompositionStart={() => { composing.current = true; }}
          onCompositionEnd={event => {
            composing.current = false;
            onQueryChange(event.currentTarget.value);
          }}
          onChange={event => {
            setSearch(event.target.value);
            if (!composing.current) onQueryChange(event.target.value);
          }}
        />
      </label>
      {children}
    </section>
  );
}
