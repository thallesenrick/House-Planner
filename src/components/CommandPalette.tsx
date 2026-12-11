import { useEffect, useState } from 'react';
import { ArrowUpRight, Box, CreditCard, Heart, Home, Palette, Plus, ReceiptText, Search } from 'lucide-react';
import { Modal } from './Modal';
import { NavTab } from '../types';

export function CommandPalette({ open, onClose, onNavigate, onNewExpense, onAppearance }: {
  open: boolean;
  onClose: () => void;
  onNavigate: (tab: NavTab) => void;
  onNewExpense: () => void;
  onAppearance: () => void;
}) {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(0);
  useEffect(() => { if (open) { setQuery(''); setSelected(0); } }, [open]);
  const commands = [
    { label: 'Visão geral', detail: 'Resumo da casa', keywords: 'inicio dashboard casa', icon: Home, run: () => onNavigate('dashboard') },
    { label: 'Carteira', detail: 'Cartões e faturas', keywords: 'cartoes parcelas limites', icon: CreditCard, run: () => onNavigate('cards') },
    { label: 'Contas da casa', detail: 'Cobranças e vencimentos', keywords: 'agua energia internet pagar', icon: ReceiptText, run: () => onNavigate('house-bills') },
    { label: 'Desejos', detail: 'Planejar a próxima compra', keywords: 'wishlist compras', icon: Heart, run: () => onNavigate('wishlist') },
    { label: 'Produtos', detail: 'Tudo o que já é seu', keywords: 'inventario garantia bens', icon: Box, run: () => onNavigate('products') },
    { label: 'Novo lançamento', detail: 'Registrar despesa ou entrada', keywords: 'novo gasto receita adicionar', icon: Plus, run: onNewExpense },
    { label: 'Aparência', detail: 'Modo claro ou escuro', keywords: 'tema claro escuro', icon: Palette, run: onAppearance },
  ];
  const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const results = commands.filter(item => normalize(`${item.label} ${item.detail} ${item.keywords}`).includes(normalize(query.trim())));
  const execute = (index: number) => { const item = results[index]; if (item) { onClose(); item.run(); } };
  return (
    <Modal open={open} onClose={onClose} title="Buscar no MORA" maxWidthClass="max-w-xl">
      <div className="command-search">
        <Search size={20} aria-hidden="true" />
        <input autoFocus aria-label="Buscar telas e ações" placeholder="O que você quer fazer?" value={query}
          role="combobox" aria-expanded="true" aria-controls="command-results" aria-autocomplete="list"
          aria-activedescendant={results.length ? `command-${selected}` : undefined}
          onChange={event => { setQuery(event.target.value); setSelected(0); }}
          onKeyDown={event => {
            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
              event.preventDefault();
              if (results.length) setSelected(index => (index + (event.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length);
            }
            if (event.key === 'Enter') { event.preventDefault(); execute(selected); }
          }} />
        <kbd>esc</kbd>
      </div>
      <p className="command-caption">{query ? 'Resultados' : 'Telas e ações rápidas'}</p>
      <div id="command-results" role="listbox" aria-label="Resultados da busca" className="command-results">
        {results.map((item, index) => (
          <button key={item.label} id={`command-${index}`} role="option" aria-selected={selected === index}
            onMouseMove={() => setSelected(index)} onClick={() => execute(index)} className="command-result">
            <span className="command-icon"><item.icon size={19} /></span>
            <span className="command-copy"><strong>{item.label}</strong><small>{item.detail}</small></span>
            <ArrowUpRight size={16} aria-hidden="true" />
          </button>
        ))}
      </div>
      {!results.length && <p className="command-empty">Nenhuma ação encontrada. Tente “cartões”, “tema” ou “gasto”.</p>}
      <div className="command-footer"><span>↑ ↓ para navegar</span><span>↵ para abrir</span></div>
    </Modal>
  );
}
