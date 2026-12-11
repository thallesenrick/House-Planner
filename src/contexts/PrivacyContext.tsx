import React, { createContext, useContext } from 'react';
import { formatBRL } from '../utils/format';

interface PrivacyContextValue {
  hideValues: boolean;
  toggleHideValues: () => void;
  fmt: (value: number) => string;
  fmtAxis: (value: number) => string;
  mask: (formatted: string) => string;
  maskText: (text: string) => string;
}

const MASK = 'R$ ••••';

const defaultValue: PrivacyContextValue = {
  hideValues: false,
  toggleHideValues: () => {},
  fmt: (value) => formatBRL(value),
  fmtAxis: (value) => `R$${value}`,
  mask: (formatted) => formatted,
  maskText: (text) => text,
};

const PrivacyContext = createContext<PrivacyContextValue>(defaultValue);

export const PrivacyProvider: React.FC<{
  hideValues: boolean;
  toggleHideValues: () => void;
  children: React.ReactNode;
}> = ({ hideValues, toggleHideValues, children }) => {
  const value: PrivacyContextValue = {
    hideValues,
    toggleHideValues,
    fmt: (v) => (hideValues ? MASK : formatBRL(v)),
    fmtAxis: (v) => (hideValues ? '•••' : `R$${v}`),
    mask: (formatted) => (hideValues ? MASK : formatted),
    maskText: (text) =>
      hideValues ? text.replace(/-?R\$\s*[\d.,]+/g, MASK) : text,
  };
  return <PrivacyContext.Provider value={value}>{children}</PrivacyContext.Provider>;
};

export function usePrivacy(): PrivacyContextValue {
  return useContext(PrivacyContext);
}
