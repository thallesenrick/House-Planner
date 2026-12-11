import React from 'react';
import { getStatusMeta, type SystemStatusKey } from '../utils/status';

interface StatusBadgeProps {
  status: SystemStatusKey;
  /** Override visible text (e.g. "2/5 pagas" or "Vence em 3d") while preserving unified styling */
  label?: string;
  /** Use shorter label variant when space is tight */
  compact?: boolean;
  /** Optional click handler (renders as accessible button) */
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  title?: string;
  className?: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  status,
  label,
  compact = false,
  onClick,
  title,
  className = '',
}) => {
  const meta = getStatusMeta(status);
  const text = label ?? (compact ? meta.shortLabel : meta.label);
  const style: React.CSSProperties = {
    color: meta.color,
    backgroundColor: `color-mix(in srgb, ${meta.color} 12%, transparent)`,
  };
  const baseClass = `inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-medium leading-tight ${className}`;

  const dot = (
    <span
      aria-hidden="true"
      className="h-1.5 w-1.5 shrink-0 rounded-full"
      style={{ backgroundColor: meta.color }}
    />
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        title={title}
        className={`${baseClass} cursor-pointer transition-opacity hover:opacity-80`}
        style={style}
      >
        {dot}
        <span>{text}</span>
      </button>
    );
  }

  return (
    <span title={title} className={baseClass} style={style}>
      {dot}
      <span>{text}</span>
    </span>
  );
};
