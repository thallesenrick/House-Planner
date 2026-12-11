import { useState } from 'react';
import { AnimatePresence, motion, useMotionTemplate, useMotionValue, useReducedMotion, useSpring } from 'framer-motion';
import { ArrowUpRight, CalendarDays, Check, Copy, RotateCcw, Settings2, ShieldCheck, Wifi } from 'lucide-react';
import type { CreditCard } from '../types';
import { BankLogo, getIssuerMeta } from './BankLogo';
import { HapvidaBottomArt } from './HealthCardVisual';
import { usePrivacy } from '../contexts/PrivacyContext';

export function WalletCardStage({ card, total, onEdit }: { card: CreditCard; total: number; onEdit: () => void }) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={card.id}
        initial={{ opacity: 0, y: 12, scale: 0.99 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -8, scale: 0.99 }}
        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      >
        <CardExperience card={card} total={total} onEdit={onEdit} />
      </motion.div>
    </AnimatePresence>
  );
}

function CardExperience({ card, total, onEdit }: { card: CreditCard; total: number; onEdit: () => void }) {
  const [flipped, setFlipped] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const reduced = useReducedMotion();
  const { fmt, hideValues } = usePrivacy();

  const tiltX = useMotionValue(0);
  const tiltY = useMotionValue(0);
  const glareX = useMotionValue(50);
  const glareY = useMotionValue(20);

  const rotateX = useSpring(tiltX, { stiffness: 190, damping: 24 });
  const rotateY = useSpring(tiltY, { stiffness: 190, damping: 24 });
  const smoothGlareX = useSpring(glareX, { stiffness: 160, damping: 26 });
  const smoothGlareY = useSpring(glareY, { stiffness: 160, damping: 26 });
  const glareBackground = useMotionTemplate`radial-gradient(circle 240px at ${smoothGlareX}% ${smoothGlareY}%, rgba(255, 255, 255, 0.28), rgba(255, 255, 255, 0.06) 45%, transparent 72%)`;

  const isHealth = card.issuer === 'health';
  const isBank = !isHealth && card.issuer !== 'mei';
  const utilization = card.limit > 0 ? Math.min(100, Math.max(0, (total / card.limit) * 100)) : 0;
  const available = Math.max(0, card.limit - Math.max(0, total));
  const issuer = getIssuerMeta(card.issuer);
  const kind = isHealth ? 'Plano de saúde' : card.issuer === 'mei' ? 'Conta MEI' : 'Cartão de crédito';
  const identity = hideValues ? '••••' : isBank ? `•••• ${card.last4}` : card.memberNumber || 'Não informado';
  const brand = isHealth ? '#f58216' : card.issuer === 'mei' ? '#0f766e' : card.color;

  const copyHealthCode = (event: React.MouseEvent) => {
    event.stopPropagation();
    if (!card.memberNumber || hideValues) return;
    navigator.clipboard?.writeText(card.memberNumber).catch(() => {});
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 1600);
  };

  const meterTone =
    utilization >= 85
      ? '#ff3b30'
      : utilization >= 60
        ? '#ff9500'
        : brand;

  return (
    <div className="wallet-showcase" style={{ '--wallet-brand': brand } as React.CSSProperties}>
      {/* Left: Apple Wallet Interactive Metallic / Liquid Glass Card Theater */}
      <div className="wallet-card-theater">
        <div className="wallet-card-halo" aria-hidden="true" />
        <div className="wallet-card-perspective">
          <motion.div
            className="wallet-card-tilt"
            style={reduced ? undefined : { rotateX, rotateY }}
            onPointerMove={(event) => {
              if (reduced || event.pointerType !== 'mouse') return;
              const bounds = event.currentTarget.getBoundingClientRect();
              const px = (event.clientX - bounds.left) / bounds.width;
              const py = (event.clientY - bounds.top) / bounds.height;
              tiltX.set((py - 0.5) * -10);
              tiltY.set((px - 0.5) * 13);
              glareX.set(px * 100);
              glareY.set(py * 100);
            }}
            onPointerLeave={() => {
              tiltX.set(0);
              tiltY.set(0);
              glareX.set(50);
              glareY.set(20);
            }}
          >
            <button
              type="button"
              className="wallet-flip-button"
              aria-pressed={flipped}
              aria-label={flipped ? `Mostrar frente de ${card.label}` : `Virar ${card.label} para ver informações`}
              onClick={() => setFlipped((value) => !value)}
              onKeyDown={(event) => {
                if (event.key === 'Escape') setFlipped(false);
              }}
            >
              <motion.span
                className="wallet-card-rotor"
                animate={reduced ? { opacity: 1 } : { rotateY: flipped ? 180 : 0 }}
                transition={{ type: 'spring', stiffness: 105, damping: 20, mass: 1.05 }}
              >
                {/* Front Face */}
                {isHealth ? (
                  <span
                    className={`wallet-card-face wallet-card-hapvida ${reduced && flipped ? 'wallet-face-hidden' : ''}`}
                    aria-hidden={flipped}
                  >
                    {!reduced && (
                      <motion.span
                        className="wallet-card-glare"
                        style={{ background: glareBackground }}
                        aria-hidden="true"
                      />
                    )}
                    <span className="wallet-hapvida-upper">
                      <span>
                        <span className="wallet-hapvida-pill">{card.planLabel || 'Saúde + Odonto'}</span>
                        <span className="wallet-hapvida-plan">{card.label || 'NOME DO PLANO'}</span>
                        <span className="wallet-hapvida-holder">
                          {hideValues ? '•••• ••••' : card.holderName || 'Nome do titular'}
                        </span>
                      </span>
                      <span className="wallet-hapvida-meta">
                        <span>
                          <small>Código da carteirinha</small>
                          <span className="wallet-hapvida-code-row">
                            <strong className="tabular-nums">{identity}</strong>
                            {card.memberNumber && !hideValues && (
                              <span
                                role="button"
                                tabIndex={0}
                                onClick={copyHealthCode}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    copyHealthCode(e as unknown as React.MouseEvent);
                                  }
                                }}
                                title={copiedCode ? 'Copiado!' : 'Copiar código da carteirinha'}
                                aria-label="Copiar código da carteirinha"
                                className="wallet-hapvida-copy"
                              >
                                {copiedCode ? <Check size={13} color="#16a34a" /> : <Copy size={13} />}
                              </span>
                            )}
                          </span>
                        </span>
                        <span>
                          <small>Rede</small>
                          <strong>{card.network || 'NACIONAL'}</strong>
                        </span>
                      </span>
                    </span>
                    <span className="wallet-hapvida-art">
                      <HapvidaBottomArt className="h-full w-full" />
                      <span className="wallet-hapvida-titular">Titular</span>
                    </span>
                  </span>
                ) : (
                  <span
                    className={`wallet-card-face wallet-card-front ${reduced && flipped ? 'wallet-face-hidden' : ''}`}
                    aria-hidden={flipped}
                  >
                    <span className="wallet-card-art" aria-hidden="true" />
                    {!reduced && (
                      <motion.span
                        className="wallet-card-glare"
                        style={{ background: glareBackground }}
                        aria-hidden="true"
                      />
                    )}
                    <span className="wallet-card-top">
                      <span className="wallet-bank-mark">
                        <BankLogo issuer={card.issuer} color="#ffffff" className="h-6 w-8" />
                      </span>
                      <span className="wallet-card-name">
                        {card.label}
                        <small>{issuer.name}</small>
                      </span>
                      {isBank ? (
                        <Wifi size={20} className="wallet-contactless" />
                      ) : (
                        <ShieldCheck size={20} className="opacity-80" />
                      )}
                    </span>

                    <span className="wallet-card-middle">
                      {isBank ? (
                        <span className="wallet-chip" aria-hidden="true">
                          <i />
                          <i />
                          <i />
                        </span>
                      ) : (
                        <span className="wallet-pass-badge">
                          <ShieldCheck size={20} strokeWidth={1.6} />
                        </span>
                      )}
                      <span className="wallet-card-kind">{isBank ? 'Crédito' : card.planLabel || kind}</span>
                    </span>

                    <span className="wallet-card-bottom">
                      <span>
                        <small>{isBank ? 'Número do cartão' : 'CNPJ'}</small>
                        <strong className="tabular-nums">{identity}</strong>
                      </span>
                      <span className="wallet-card-owner">{hideValues ? '••••' : card.holderName || kind}</span>
                    </span>
                  </span>
                )}

                {/* Back Face */}
                <span
                  className={`wallet-card-face wallet-card-back ${reduced ? 'wallet-card-back-reduced' : ''} ${reduced && !flipped ? 'wallet-face-hidden' : ''}`}
                  aria-hidden={!flipped}
                >
                  <span className="wallet-back-stripe" aria-hidden="true" />
                  <span className="wallet-back-body">
                    <span className="wallet-back-heading">
                      <ShieldCheck size={16} />
                      <span>
                        {isBank
                          ? 'Detalhes do cartão'
                          : card.issuer === 'health'
                            ? 'Detalhes do plano'
                            : 'Detalhes da conta'}
                      </span>
                      <RotateCcw size={14} className="opacity-70" />
                    </span>
                    <span className="wallet-back-row">
                      <small>Titular</small>
                      <strong>{hideValues ? '••••' : card.holderName || 'Não informado'}</strong>
                    </span>
                    <span className="wallet-back-row">
                      <small>{isBank ? 'Final do cartão' : card.issuer === 'mei' ? 'CNPJ' : 'Número do plano'}</small>
                      <strong className="tabular-nums">{identity}</strong>
                    </span>
                    <span className="wallet-back-grid">
                      <span>
                        <small>Vencimento</small>
                        <strong>{card.dueDay ? `Dia ${card.dueDay}` : 'A definir'}</strong>
                      </span>
                      <span>
                        <small>{isBank ? 'Fechamento' : 'Mensalidade'}</small>
                        <strong className="tabular-nums">
                          {isBank ? (card.closingDay ? `Dia ${card.closingDay}` : 'A definir') : fmt(card.monthlyFee ?? 0)}
                        </strong>
                      </span>
                    </span>
                  </span>
                </span>
              </motion.span>
            </button>
          </motion.div>
        </div>

        {/* Floating Liquid Glass Card Action Capsule */}
        <div className="wallet-card-controls">
          <button type="button" onClick={() => setFlipped((value) => !value)} aria-pressed={flipped}>
            <RotateCcw size={14} />
            {flipped ? 'Ver frente' : 'Virar cartão'}
          </button>
          <span aria-hidden="true" />
          <button type="button" onClick={onEdit}>
            <Settings2 size={14} />
            Editar
          </button>
        </div>
      </div>

      {/* Right: Apple Card Balance & Limit Inspector */}
      <div className="wallet-inspector">
        <div className="wallet-inspector-heading">
          <span className="wallet-type">
            <span />
            {kind}
          </span>
          <button type="button" className="apple-icon-btn" onClick={onEdit} aria-label={`Editar ${card.label}`}>
            <Settings2 size={16} />
          </button>
        </div>

        <h2>{card.label}</h2>
        <p className="wallet-inspector-description">
          {isBank ? 'Acompanhe fatura, limite disponível e parcelas em tempo real.' : card.planLabel || 'Compromisso mensal recorrente organizado na sua carteira.'}
        </p>

        <div className="wallet-available">
          <span>
            {isBank ? (card.limit > 0 ? 'Limite disponível após esta fatura' : 'Fatura do mês') : 'Mensalidade cadastrada'}
          </span>
          <strong>{fmt(isBank ? (card.limit > 0 ? available : total) : card.monthlyFee ?? 0)}</strong>
        </div>

        {isBank && card.limit > 0 && (
          <div className="wallet-credit-meter">
            <div>
              <span>Uso nesta fatura</span>
              <span className="tabular-nums font-semibold" style={{ color: 'var(--ink-primary)' }}>
                {hideValues ? '•••' : `${utilization.toFixed(0)}%`} de {fmt(card.limit)}
              </span>
            </div>
            <div
              className="wallet-meter-track"
              role="progressbar"
              aria-label="Uso do limite nesta fatura"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={hideValues ? undefined : Math.round(utilization)}
              aria-valuetext={hideValues ? 'Valor oculto' : undefined}
            >
              <motion.span
                initial={{ width: 0 }}
                animate={{ width: hideValues ? '0%' : `${utilization}%` }}
                transition={{ duration: reduced ? 0 : 0.72, ease: [0.22, 1, 0.36, 1] }}
                style={{ background: meterTone }}
              />
            </div>
            <div className="wallet-meter-caption">
              <span>Fatura atual: {fmt(total)}</span>
              <span>{utilization >= 85 ? 'Atenção ao limite' : utilization >= 60 ? 'Uso moderado' : 'Limite saudável'}</span>
            </div>
          </div>
        )}

        <div className="wallet-date-row">
          <div className="wallet-date-pill">
            <CalendarDays size={16} />
            <div>
              <small>Vencimento</small>
              <strong>{card.dueDay ? `Todo dia ${card.dueDay}` : 'A definir'}</strong>
            </div>
          </div>
          <div className="wallet-date-pill">
            <ArrowUpRight size={16} />
            <div>
              <small>{isBank ? 'Fechamento' : 'Identificação'}</small>
              <strong className="tabular-nums">
                {isBank ? (card.closingDay ? `Todo dia ${card.closingDay}` : 'A definir') : identity}
              </strong>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
