import React from 'react';
import { motion } from 'framer-motion';

interface BlurTextProps {
  text: string;
  className?: string;
  delay?: number;
}

export const BlurText: React.FC<BlurTextProps> = ({
  text,
  className = '',
  delay = 0.04,
}) => {
  const words = text.split(' ');
  return (
    <span className={`inline-flex flex-wrap gap-x-[0.28em] ${className}`}>
      {words.map((word, idx) => (
        <motion.span
          key={`${word}-${idx}`}
          initial={{ opacity: 0, filter: 'blur(8px)', y: 10 }}
          animate={{ opacity: 1, filter: 'blur(0px)', y: 0 }}
          transition={{ duration: 0.42, delay: idx * delay, ease: [0.22, 1, 0.36, 1] }}
          className="inline-block"
        >
          {word}
        </motion.span>
      ))}
    </span>
  );
};

interface ShinyTextProps {
  text: string;
  className?: string;
}

export const ShinyText: React.FC<ShinyTextProps> = ({ text, className = '' }) => {
  return (
    <span
      className={`animate-shine inline-block bg-clip-text ${className}`}
      style={{
        backgroundImage:
          'linear-gradient(120deg, var(--ink-primary) 35%, var(--accent-primary) 50%, var(--ink-primary) 65%)',
        backgroundSize: '200% 100%',
        WebkitTextFillColor: 'transparent',
      }}
    >
      {text}
    </span>
  );
};

interface AnimatedItemProps extends React.PropsWithChildren {
  index?: number;
  className?: string;
}

export const AnimatedListItem: React.FC<AnimatedItemProps> = ({
  children,
  index = 0,
  className = '',
}) => (
  <motion.div
    initial={{ opacity: 0, y: 12 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{
      duration: 0.28,
      delay: Math.min(index * 0.04, 0.36),
      ease: [0.22, 1, 0.36, 1],
    }}
    className={className}
  >
    {children}
  </motion.div>
);
