import type { Category } from '../types';
import { CATEGORY_COLORS } from '../utils/format';
import { CategoryVisualMark } from './BrandMark';

export function CategoryBadge({ category }: { category: Category }) {
  const color = CATEGORY_COLORS[category] ?? '#64748b';
  return (
    <span
      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-medium"
      style={{
        color,
        backgroundColor: `color-mix(in srgb, ${color} 11%, transparent)`,
      }}
    >
      <CategoryVisualMark category={category} size="xs" />
      <span>{category}</span>
    </span>
  );
}
