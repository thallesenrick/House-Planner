import React, { useEffect, useRef } from 'react';
import { animate, useMotionValue, useReducedMotion } from 'framer-motion';
import { usePrivacy } from '../../contexts/PrivacyContext';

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
  duration = 0.45,
  prefix = '',
  suffix = '',
  decimals = 2,
  className = '',
  currency = false,
}) => {
  const ref = useRef<HTMLSpanElement>(null);
  const motionValue = useMotionValue(from);

  const reducedMotion = useReducedMotion();
  const { hideValues } = usePrivacy();

  const formatNumber = (val: number) => {
    if (currency && hideValues) {
      return 'R$ •••••';
    }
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
    const controls = animate(motionValue, to, {
      duration: reducedMotion ? 0 : duration,
      ease: 'easeOut',
    });
    return () => controls.stop();
  }, [to, from, motionValue, duration, reducedMotion]);

  useEffect(() => {
    const update = (value: number) => {
      if (ref.current) ref.current.textContent = formatNumber(value);
    };
    update(motionValue.get());
    return motionValue.on('change', update);
  }, [motionValue, currency, decimals, prefix, suffix, hideValues]);

  return (
    <span ref={ref} className={'tabular-nums ' + className}>
      {formatNumber(to)}
    </span>
  );
};
