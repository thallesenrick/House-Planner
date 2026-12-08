import { useState } from 'react';
import { Pencil, Plus, Check } from 'lucide-react';
import { SpotlightCard } from './reactbits';

export function RoomManager({ rooms, onSave }: { rooms: string[]; onSave: (name: string, previous?: string) => void }) {
  const [name, setName] = useState('');
  const [editing, setEditing] = useState<string>();
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  return <div className="mt-5 border-t pt-4" style={{ borderColor: 'var(--border-soft)' }}>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <span className="font-mono text-[10px] uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>Gerenciar cômodos</span>
      <button id="room-name" type="button" onClick={() => { setOpen(true); setEditing(undefined); setName(''); setError(''); }} aria-expanded={open} aria-controls="room-editor" className="retro-btn inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold" style={{ backgroundColor: 'var(--accent-tint-15)', color: 'var(--accent-primary)' }}><Plus className="h-3.5 w-3.5" />Adicionar cômodo</button>
    </div>
    {rooms.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{rooms.map(room => <button type="button" key={room} className="retro-btn rounded-full inline-flex items-center gap-2 px-3 py-2 text-xs" onClick={() => { setOpen(true); setEditing(room); setName(room); setError(''); }} aria-label={`Renomear ${room}`}>{room}<Pencil className="h-3 w-3" /></button>)}</div>}
    {open && <form id="room-editor" className="mt-3 flex flex-wrap gap-2" onSubmit={event => {
      event.preventDefault();
      const clean = name.trim();
      if (!clean) { setError('Digite o nome do cômodo.'); return; }
      if (rooms.some(room => room !== editing && room.toLocaleLowerCase() === clean.toLocaleLowerCase())) { setError('Já existe um cômodo com esse nome.'); return; }
      onSave(clean, editing); setName(''); setEditing(undefined); setError(''); setOpen(false);
    }}>
      <input autoFocus aria-label="Nome do cômodo" className="retro-input min-w-0 flex-1 rounded-xl px-4 py-2.5" maxLength={60} placeholder="Ex.: Ateliê, quarto da Bia, jardim…" value={name} onChange={event => setName(event.target.value)} />
      <button className="retro-btn inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold" style={{ background: 'var(--accent-primary)', color: 'white' }}>{editing ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}{editing ? 'Salvar nome' : 'Criar cômodo'}</button>
      <button type="button" className="px-3 text-sm" onClick={() => { setOpen(false); setName(''); setEditing(undefined); setError(''); }}>Cancelar</button>
    </form>}
    {error && <p role="alert" className="mt-2 text-sm text-red-600">{error}</p>}
  </div>;
}

export function EmptyChart({ title, description, action, onClick }: { title: string; description: string; action: string; onClick: () => void }) {
  return <SpotlightCard interactive={false} className="min-h-72 p-6">
    <p className="font-mono text-[10px] font-bold uppercase tracking-wider">Uma página para os seus planos</p>
    <h3 className="mt-2 font-display text-lg font-bold">{title}</h3>
    <div className="bg-[var(--bg-surface-alt)] mt-5 flex flex-col items-center justify-center gap-4 rounded-xl border border-dashed p-7 text-center">
      <span aria-hidden="true" className="font-editorial text-4xl">✳</span>
      <p className="max-w-xs text-sm" style={{ color: 'var(--ink-secondary)' }}>{description}</p>
      <button type="button" onClick={onClick} className="retro-btn inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold" style={{ background: 'var(--accent-primary)', color: '#fff' }}><Plus className="h-4 w-4" />{action}</button>
    </div>
  </SpotlightCard>;
}
