import { ArrowUpRight, Layers, MoveUpRight } from 'lucide-react';
import { CasaState, NavTab } from '../types';

export function HomeEditorial({ state, onNavigate }: { state: CasaState; onNavigate: (tab: NavTab) => void }) {
  const wishes = state.wishlist.filter(item => item.status !== 'comprado');
  const next = wishes.find(item => item.status === 'pronto') ?? wishes.find(item => item.priority === 'alta') ?? wishes[0];
  return <aside className="home-editorial" aria-label="Planos e espaços da sua casa">
    <div className="home-editorial-heading"><span><span className="home-editorial-dot" /> VIDA EM CONSTRUÇÃO</span><span>MORA / 01</span></div>
    <div className="home-editorial-art" aria-hidden="true">
      <div className="home-art-sheet home-art-sheet-back" />
      <div className="home-art-sheet home-art-sheet-front">
        <span className="home-art-registration">M / ESTUDO DO MORAR</span>
        <div className="home-art-arch"><div className="home-art-sun" /><div className="home-art-horizon" /></div>
        <div className="home-art-caption"><span>Um lugar para<br /><em>o que vem.</em></span><MoveUpRight size={23} strokeWidth={1} /></div>
      </div>
      <span className="home-art-side-note">CADA ESCOLHA, UM NOVO COMEÇO.</span>
      <span className="home-art-edition">01 — ∞</span>
    </div>
    <button className="home-editorial-next" type="button" onClick={() => onNavigate('wishlist')}>
      <span className="home-editorial-next-icon"><Layers size={16} strokeWidth={1.5} /></span>
      <span className="home-editorial-next-copy"><small>{next ? 'O PRÓXIMO CAPÍTULO' : 'SEUS PRÓXIMOS CAPÍTULOS'}</small><strong>{next?.title || 'O que falta para a casa ser sua cara?'}</strong></span>
      <ArrowUpRight size={19} strokeWidth={1.5} />
    </button>
    <div className="home-editorial-footnote">
      <button type="button" onClick={() => onNavigate('products')}>{state.rooms.length} ambientes <span>/</span> {state.products.length} produtos <ArrowUpRight size={12} /></button>
      <span>{wishes.length} {wishes.length === 1 ? 'plano pela frente' : 'planos pela frente'}</span>
    </div>
  </aside>;
}
