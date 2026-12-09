import React from 'react';
import {
  Armchair,
  Lamp,
  Receipt,
  Refrigerator,
  Repeat,
  Shirt,
  ShoppingBasket,
  Sparkles,
  Tag,
  Tv,
  Utensils,
  UtensilsCrossed,
  Wrench,
} from 'lucide-react';
import type { Category } from '../types';
import { CATEGORY_COLORS } from '../utils/format';

export type BrandLogoKey = 'ifood' | 'uber' | 'shopee' | '99';

export function resolveBrandKey(value?: string): BrandLogoKey | null {
  if (!value) return null;
  const low = value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
  if (low === 'ifood' || low.includes('ifood') || low.startsWith('ifd*')) return 'ifood';
  if (low === 'uber' || low.includes('uber')) return 'uber';
  if (low === 'shopee' || low.includes('shopee')) return 'shopee';
  if (
    low === '99' ||
    low === '99 corridas' ||
    low === '99 food' ||
    low === '99food' ||
    low === '99 ride' ||
    /\b99\s*(corrida|food|app|pop|ride|taxi)\b|\b99\*|\b99pop\b|\b99app\b/.test(low)
  ) {
    return '99';
  }
  return null;
}

const SIZE_CLASSES = {
  xs: 'h-4 w-4 rounded-[5px]',
  sm: 'h-5 w-5 rounded-[6px]',
  md: 'h-7 w-7 rounded-lg',
  lg: 'h-9 w-9 rounded-xl',
} as const;

const ICON_SIZES = {
  xs: 'h-2.5 w-2.5',
  sm: 'h-3 w-3',
  md: 'h-3.5 w-3.5',
  lg: 'h-4 w-4',
} as const;

export const BrandLogoMark: React.FC<{
  brand: BrandLogoKey;
  size?: keyof typeof SIZE_CLASSES;
  className?: string;
}> = ({ brand, size = 'sm', className = '' }) => {
  const box = SIZE_CLASSES[size];

  if (brand === 'ifood') {
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center overflow-hidden border border-black/15 shadow-xs ${box} ${className}`}
        style={{ backgroundColor: '#EA1D2C' }}
        title="iFood"
      >
        <svg viewBox="0 0 32 32" className="h-full w-full" fill="none" aria-hidden="true">
          <text
            x="16"
            y="16.5"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="11.2"
            fontWeight="800"
            fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
            letterSpacing="-0.5"
          >
            iFood
          </text>
          <path
            d="M8.5 21.5C12.5 25.2 19.5 25.2 23.8 21.2"
            stroke="#FFFFFF"
            strokeWidth="2.3"
            strokeLinecap="round"
          />
          <path
            d="M21.2 20.6L24.4 20.9L23.5 24"
            stroke="#FFFFFF"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
    );
  }

  if (brand === 'uber') {
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center overflow-hidden border border-white/20 shadow-xs ${box} ${className}`}
        style={{ backgroundColor: '#09090B' }}
        title="Uber"
      >
        <svg viewBox="0 0 32 32" className="h-full w-full" fill="none" aria-hidden="true">
          <text
            x="16"
            y="19.8"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="11.6"
            fontWeight="700"
            fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
            letterSpacing="-0.4"
          >
            Uber
          </text>
        </svg>
      </span>
    );
  }

  if (brand === 'shopee') {
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center overflow-hidden border border-black/15 shadow-xs ${box} ${className}`}
        style={{ backgroundColor: '#EE4D2D' }}
        title="Shopee"
      >
        <svg viewBox="0 0 32 32" className="h-full w-full" fill="none" aria-hidden="true">
          <path
            d="M11.8 10.6V9.2A4.2 4.2 0 0 1 20.2 9.2V10.6"
            stroke="#FFFFFF"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <rect
            x="7"
            y="10.6"
            width="18"
            height="15.2"
            rx="3.2"
            stroke="#FFFFFF"
            strokeWidth="2.1"
            fill="rgba(255,255,255,0.08)"
          />
          <text
            x="16"
            y="22.1"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="12.2"
            fontWeight="800"
            fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
          >
            S
          </text>
        </svg>
      </span>
    );
  }

  // 99 (usado tanto para 99 Corridas quanto para 99 Food)
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden border border-black/15 shadow-xs ${box} ${className}`}
      style={{ backgroundColor: '#FFCC00' }}
      title="99"
    >
      <svg viewBox="0 0 32 32" className="h-full w-full" fill="none" aria-hidden="true">
        <text
          x="16"
          y="21.5"
          textAnchor="middle"
          fill="#111827"
          fontSize="15.5"
          fontWeight="900"
          fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
          letterSpacing="-1.1"
        >
          99
        </text>
      </svg>
    </span>
  );
};

export function getCategoryLucideIcon(category?: string): React.ElementType {
  switch (category) {
    case 'Shein':
      return Shirt;
    case 'Alimentação':
      return Utensils;
    case 'Contas Fixas':
      return Receipt;
    case 'Mercado & Dispensa':
      return ShoppingBasket;
    case 'Eletrodomésticos':
      return Refrigerator;
    case 'Móveis':
      return Armchair;
    case 'Decoração':
      return Lamp;
    case 'Eletrônicos':
      return Tv;
    case 'Utensílios':
      return UtensilsCrossed;
    case 'Manutenção & Obra':
      return Wrench;
    case 'Limpeza':
      return Sparkles;
    case 'Assinaturas Casa':
      return Repeat;
    default:
      return Tag;
  }
}

/**
 * Renders the brand logo for iFood, Uber, Shopee, 99 Corridas & 99 Food,
 * or a crisp tinted Lucide icon for every other category / merchant.
 */
export const CategoryVisualMark: React.FC<{
  name?: string;
  category?: Category | string;
  size?: keyof typeof SIZE_CLASSES;
  className?: string;
}> = ({ name, category, size = 'sm', className = '' }) => {
  const brand = resolveBrandKey(name) ?? resolveBrandKey(category);
  if (brand) {
    return <BrandLogoMark brand={brand} size={size} className={className} />;
  }

  const Icon = getCategoryLucideIcon(category ?? name);
  const color =
    CATEGORY_COLORS[(category ?? name) as Category] ?? '#64748b';
  const box = SIZE_CLASSES[size];
  const iconCls = ICON_SIZES[size];

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center ${box} ${className}`}
      style={{
        color,
        backgroundColor: `color-mix(in srgb, ${color} 15%, transparent)`,
        border: `1px solid color-mix(in srgb, ${color} 28%, transparent)`,
      }}
      aria-hidden="true"
    >
      <Icon className={iconCls} />
    </span>
  );
};
