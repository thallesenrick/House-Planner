import React from 'react';
import { Store } from 'lucide-react';
import { CustomStore } from '../types';

export const BUILT_IN_STORES = [
  'Magalu',
  'Madesa',
  'Amazon',
  'Carajás',
  'Mercado Livre',
  'Zenir',
  'Shopee',
] as const;

let customStoresRegistry: CustomStore[] = [];

export function setCustomStoresRegistry(stores?: CustomStore[]) {
  customStoresRegistry = stores || [];
}

interface StoreBadgeProps {
  store?: string;
  showName?: boolean;
  size?: 'xs' | 'sm';
  className?: string;
  customStoreOverride?: CustomStore;
}

function normalizeStore(raw?: string): string {
  return (raw || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export const StoreLogoIcon: React.FC<{
  store?: string;
  size?: 'xs' | 'sm';
  customStoreOverride?: CustomStore;
}> = ({
  store,
  size = 'sm',
  customStoreOverride,
}) => {
  const key = normalizeStore(store);
  const boxClass =
    size === 'xs'
      ? 'h-4 w-4 rounded-[4px] text-[9px]'
      : 'h-5 w-5 rounded-[5px] text-[10px]';

  // Custom user-added store (live preview override OR registered custom store)
  const matchedCustom =
    customStoreOverride ||
    (key
      ? customStoresRegistry.find((s) => normalizeStore(s.name) === key)
      : undefined);

  if (matchedCustom) {
    if (matchedCustom.logoUrl) {
      return (
        <span
          className={`inline-flex shrink-0 items-center justify-center overflow-hidden border border-black/20 shadow-xs ${boxClass}`}
          style={{ backgroundColor: matchedCustom.color || '#ffffff' }}
          title={matchedCustom.name}
        >
          <img
            src={matchedCustom.logoUrl}
            alt={matchedCustom.name}
            className="h-full w-full object-contain p-[1px]"
          />
        </span>
      );
    }
    const initials =
      matchedCustom.shortCode?.trim().slice(0, 2).toUpperCase() ||
      matchedCustom.name.trim().slice(0, 2).toUpperCase() ||
      'L';
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center border border-black/25 font-mono font-extrabold text-white shadow-xs ${boxClass}`}
        style={{ backgroundColor: matchedCustom.color || '#16A34A' }}
        title={matchedCustom.name}
      >
        <span className={initials.length > 1 ? 'text-[8px] leading-none' : 'text-[10px] leading-none'}>
          {initials}
        </span>
      </span>
    );
  }

  // Magalu / Magazine Luiza
  if (key.includes('magalu') || key.includes('magazine')) {
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center border border-black/20 font-bold text-white shadow-xs ${boxClass}`}
        style={{ backgroundColor: '#0086FF' }}
        title="Magalu"
      >
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none">
          <path
            d="M4 15V8.5L8.2 13L12 8.5L15.8 13L20 8.5V15"
            stroke="#FFFFFF"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M6.5 18.2C9.8 20.1 14.2 20.1 17.5 18.2"
            stroke="#FFDF00"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </svg>
      </span>
    );
  }

  // Madesa
  if (key.includes('madesa')) {
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center border border-black/25 font-black text-white shadow-xs ${boxClass}`}
        style={{ backgroundColor: '#D9381E' }}
        title="Madesa"
      >
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none">
          <path
            d="M4.5 18V6.5L12 13L19.5 6.5V18"
            stroke="#FFFFFF"
            strokeWidth="2.8"
            strokeLinecap="square"
            strokeLinejoin="miter"
          />
          <rect x="9.5" y="15.5" width="5" height="2.4" fill="#FFD166" />
        </svg>
      </span>
    );
  }

  // Amazon
  if (key.includes('amazon')) {
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center border border-black/25 font-bold text-white shadow-xs ${boxClass}`}
        style={{ backgroundColor: '#232F3E' }}
        title="Amazon"
      >
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none">
          <text
            x="12"
            y="14"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="13"
            fontWeight="800"
            fontFamily="sans-serif"
          >
            a
          </text>
          <path
            d="M5 17.2C9 20.2 15.2 20.2 19 17.2"
            stroke="#FF9900"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            d="M16.8 16.5L19.4 17.1L18.4 19.6"
            stroke="#FF9900"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
    );
  }

  // Carajás
  if (key.includes('carajas')) {
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center border border-black/20 font-black shadow-xs ${boxClass}`}
        style={{ backgroundColor: '#007A33' }}
        title="Carajás"
      >
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none">
          <path
            d="M17.5 8.5A6.5 6.5 0 1 0 17.5 15.5"
            stroke="#F7C600"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <circle cx="13.5" cy="12" r="2.1" fill="#FFFFFF" />
        </svg>
      </span>
    );
  }

  // Mercado Livre
  if (key.includes('mercado livre') || key.includes('mercadolivre') || key === 'ml') {
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center border border-black/25 font-black shadow-xs ${boxClass}`}
        style={{ backgroundColor: '#FFE600', color: '#2D3277' }}
        title="Mercado Livre"
      >
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none">
          <ellipse cx="12" cy="12" rx="9" ry="6.5" stroke="#2D3277" strokeWidth="2.1" />
          <path
            d="M7.5 12.2L10.3 10.2L12.4 12.1L16.5 10.2"
            stroke="#2D3277"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
    );
  }

  // Zenir
  if (key.includes('zenir')) {
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center border border-black/20 font-black text-white shadow-xs ${boxClass}`}
        style={{ backgroundColor: '#004B93' }}
        title="Zenir"
      >
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none">
          <path
            d="M6.5 7H17.5L6.5 17H17.5"
            stroke="#FFFFFF"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="17.5" cy="7" r="2" fill="#E31837" />
        </svg>
      </span>
    );
  }

  // Shopee
  if (key.includes('shopee')) {
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center border border-black/20 font-black text-white shadow-xs ${boxClass}`}
        style={{ backgroundColor: '#EE4D2D' }}
        title="Shopee"
      >
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none">
          <path
            d="M8.5 8V6.8A3.5 3.5 0 0 1 15.5 6.8V8"
            stroke="#FFFFFF"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <rect x="5" y="8" width="14" height="12" rx="2.2" stroke="#FFFFFF" strokeWidth="2" />
          <text
            x="12"
            y="17"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="9.5"
            fontWeight="800"
            fontFamily="sans-serif"
          >
            S
          </text>
        </svg>
      </span>
    );
  }

  // Generic fallback badge
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center border font-mono font-bold ${boxClass}`}
      style={{
        borderColor: 'var(--border-strong)',
        backgroundColor: 'var(--bg-surface-alt)',
        color: 'var(--ink-secondary)',
      }}
      title={store || 'Loja'}
    >
      {store ? store.trim().charAt(0).toUpperCase() : <Store className="h-3 w-3" />}
    </span>
  );
};

export const StoreBadge: React.FC<StoreBadgeProps> = ({
  store,
  showName = true,
  size = 'sm',
  className = '',
  customStoreOverride,
}) => {
  if (!store) return null;
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap ${className}`}>
      <StoreLogoIcon store={store} size={size} customStoreOverride={customStoreOverride} />
      {showName && <span>{store}</span>}
    </span>
  );
};
