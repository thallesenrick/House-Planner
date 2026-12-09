import type { Category } from '../types';
import { CATEGORY_COLORS } from '../utils/format';
import { CategoryVisualMark } from './BrandMark';

export function CategoryBadge({ category }: { category: Category }) {
  const color = CATEGORY_COLORS[category] ?? '#64748b';
  return (
    <span
      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] font-semibold"
      style={{
        color,
        backgroundColor: `color-mix(in srgb, ${color} 13%, transparent)`,
        borderColor: `color-mix(in srgb, ${color} 26%, transparent)`,
      }}
    >
      <CategoryVisualMark category={category} size="xs" />
      <span>{category}</span>
    </span>
  );
}
