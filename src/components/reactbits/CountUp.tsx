import React, { useEffect, useRef } from 'react';
import { useMotionValue, useSpring } from 'framer-motion';

interface CountUpProps {
  to: number;
  from?: number;
  duration?: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  className?: string;
  currency?: boolean;
}

export const CountUp: React.FC<CountUpProps> = ({
  to,
  from = 0,
  duration = 0.9,
  prefix = '',
  suffix = '',
  decimals = 2,
  className = '',
  currency = false,
}) => {
  const ref = useRef<HTMLSpanElement>(null);
  const motionValue = useMotionValue(from);

  const damping = 22 + 30 * (1 / Math.max(duration, 0.2));
  const stiffness = 110 * (1 / Math.max(duration, 0.2));
  const springValue = useSpring(motionValue, { damping, stiffness });

  const formatNumber = (val: number) => {
    if (currency) {
      return new Intl.NumberFormat('pt-BR', {
        style: 'currency',
        currency: 'BRL',
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      }).format(val);
    }
    return `${prefix}${val.toLocaleString('pt-BR', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    })}${suffix}`;
  };

  useEffect(() => {
    if (ref.current) {
      ref.current.textContent = formatNumber(from);
    }
    const timer = setTimeout(() => {
      motionValue.set(to);
    }, 60);
    return () => clearTimeout(timer);
  }, [to, from, motionValue]);

  useEffect(() => {
    const unsubscribe = springValue.on('change', (latest) => {
      if (ref.current) {
        ref.current.textContent = formatNumber(latest);
      }
    });
    return () => unsubscribe();
  }, [springValue, currency, decimals, prefix, suffix]);

  return (
    <span ref={ref} className={`tabular-nums ${className}`}>
      {formatNumber(to)}
    </span>
  );
};
