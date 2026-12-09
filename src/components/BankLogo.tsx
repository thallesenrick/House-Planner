import React from 'react';
import { CardIssuer } from '../types';
import { Building2, HeartPulse } from 'lucide-react';

export const BANK_ISSUERS: {
  id: CardIssuer;
  name: string;
  defaultColor: string;
  secondaryColor: string;
  textColor: string;
  defaultLabel: string;
}[] = [
  { id: 'health', name: 'Plano de saúde', defaultColor: '#0e7490', secondaryColor: '#e0f2fe', textColor: '#164e63', defaultLabel: 'Plano de saúde' },
  { id: 'mei', name: 'DAS MEI', defaultColor: '#0F766E', secondaryColor: '#CCFBF1', textColor: '#115E59', defaultLabel: 'DAS MEI' },
  {
    id: 'nubank',
    name: 'Nubank',
    defaultColor: '#820AD1',
    secondaryColor: '#4C0677',
    textColor: '#FFFFFF',
    defaultLabel: 'Nubank',
  },
  {
    id: 'bb',
    name: 'Banco do Brasil',
    defaultColor: '#003882',
    secondaryColor: '#002354',
    textColor: '#F7D117',
    defaultLabel: 'Ourocard BB',
  },
];

export function getIssuerMeta(issuer?: CardIssuer) {
  return BANK_ISSUERS.find((b) => b.id === issuer) || BANK_ISSUERS.find(item => item.id === 'nubank')!;
}

export const BankLogo: React.FC<{
  issuer?: CardIssuer;
  className?: string;
  color?: string;
}> = ({ issuer = 'nubank', className = 'h-7 w-auto', color }) => {
  if (issuer === 'health') return <HeartPulse className={className} color={color ?? '#0e7490'} aria-label="Plano de saúde" />;
  if (issuer === 'mei') return <Building2 className={className} color={color ?? '#0F766E'} aria-label="DAS MEI" />;
  if (issuer === 'bb') {
    const fill = color || '#F7D117';
    return (
      <svg
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        aria-label="Banco do Brasil"
      >
        {/* Classic Banco do Brasil geometric interlaced diamond emblem */}
        <path
          d="M24 4L40 16L33.5 20.8L24 13.7L14.5 20.8L8 16L24 4Z"
          fill={fill}
        />
        <path
          d="M24 44L8 32L14.5 27.2L24 34.3L33.5 27.2L40 32L24 44Z"
          fill={fill}
        />
        <path
          d="M8 21.5L24 33.5L40 21.5V26.5L24 38.5L8 26.5V21.5Z"
          fill={fill}
          opacity="0.92"
        />
        <path
          d="M24 14.5L35 22.8L24 31L13 22.8L24 14.5Z"
          stroke={fill}
          strokeWidth="3.2"
          fill="none"
        />
      </svg>
    );
  }

  // Nubank sleek iconic "nu" wordmark
  const stroke = color || '#FFFFFF';
  return (
    <svg
      viewBox="0 0 64 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Nubank"
    >
      {/* n */}
      <path
        d="M8 30V15C8 9.8 11.8 6 17 6C22.2 6 26 9.8 26 15V30"
        stroke={stroke}
        strokeWidth="4.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* u */}
      <path
        d="M36 6V21C36 26.2 39.8 30 45 30C50.2 30 54 26.2 54 21V6"
        stroke={stroke}
        strokeWidth="4.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};
