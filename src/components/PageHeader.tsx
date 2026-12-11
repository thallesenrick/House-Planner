import { ReactNode } from 'react';

export function PageHeader({ title, subtitle, eyebrow, children }: {
  title: string;
  subtitle: string;
  eyebrow: string;
  children?: ReactNode;
}) {
  return (
    <header className="page-heading">
      <div className="page-heading-copy">
        <p className="page-eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        <p className="page-description">{subtitle}</p>
      </div>
      <div className="page-heading-actions">{children}</div>
    </header>
  );
}
