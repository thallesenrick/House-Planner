import React, { useEffect, useState } from 'react';

interface DecryptedTextProps {
  text: string;
  speed?: number;
  characters?: string;
  className?: string;
  encryptedClassName?: string;
  animateOn?: 'mount' | 'hover';
}

export const DecryptedText: React.FC<DecryptedTextProps> = ({
  text,
  speed = 32,
  characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/#*+-',
  className = '',
  encryptedClassName = 'opacity-50',
  animateOn = 'mount',
}) => {
  const [displayText, setDisplayText] = useState(text);
  const [revealedCount, setRevealedCount] = useState(animateOn === 'mount' ? 0 : text.length);
  const [isScrambling, setIsScrambling] = useState(animateOn === 'mount');

  useEffect(() => {
    if (animateOn === 'mount') {
      setRevealedCount(0);
      setIsScrambling(true);
    } else {
      setDisplayText(text);
      setRevealedCount(text.length);
    }
  }, [text, animateOn]);

  useEffect(() => {
    if (!isScrambling) return;

    let currentIndex = 0;
    const interval = setInterval(() => {
      currentIndex += 1;
      setRevealedCount(currentIndex);

      const scrambled = text
        .split('')
        .map((char, idx) => {
          if (char === ' ') return ' ';
          if (idx < currentIndex) return text[idx];
          return characters[Math.floor(Math.random() * characters.length)];
        })
        .join('');

      setDisplayText(scrambled);

      if (currentIndex >= text.length) {
        clearInterval(interval);
        setDisplayText(text);
        setIsScrambling(false);
      }
    }, speed);

    return () => clearInterval(interval);
  }, [isScrambling, text, speed, characters]);

  const handleMouseEnter = () => {
    if (animateOn === 'hover' && !isScrambling) {
      setRevealedCount(0);
      setIsScrambling(true);
    }
  };

  return (
    <span onMouseEnter={handleMouseEnter} className={`inline-block ${className}`}>
      {displayText.split('').map((char, i) => (
        <span key={i} className={i < revealedCount ? '' : encryptedClassName}>
          {char}
        </span>
      ))}
    </span>
  );
};
