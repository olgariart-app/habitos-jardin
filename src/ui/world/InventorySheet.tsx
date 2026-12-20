// Inventario: una casilla por tipo de objeto, con su icono, nombre y cantidad; casillas
// usadas, capacidad y casillas libres. Un selector filtra por categoría («Todo» los muestra
// todos juntos). Aparte, «Decoración y ropa»: lo comprado en el bazar, con cuánto hay
// colocado y cuánto guardado (no ocupa casillas). Solo consulta: no cambia nada.
import { useState } from 'react';
import { getDecor } from '../../core/game/catalog/decor';
import { ITEM_CATEGORIES, getItem } from '../../core/game/catalog/items';
import { freeSlots, slotsUsed } from '../../core/game/inventory';
import type { InventoryItem } from '../../core/game/types';
import { getDB } from '../../data/db';
import { useEconomy } from '../../data/game/economyRepo';
import { useDecorStock } from '../../data/game/layoutRepo';
import { DecorIcon } from '../../shared/DecorIcon';
import { ItemIcon } from '../../shared/ItemIcon';
import { Sheet } from '../components/Sheet';
import { Coins } from './Coins';

/** Opciones del filtro: «Todo» y una por categoría del catálogo. */
export const INVENTORY_FILTERS = [{ id: 'todo', name: 'Todo' }, ...ITEM_CATEGORIES.map((c) => ({ id: c.id, name: c.name }))];

/** Objetos que se ven con un filtro (lógica de la pantalla, sin datos). */
export function filterInventory(items: InventoryItem[], filter: string): InventoryItem[] {
  if (filter === 'todo') return items;
  return items.filter((i) => (getItem(i.itemId)?.category ?? 'otros') === filter);
}

function DecorList() {
  const stock = useDecorStock(getDB());
  if (!stock) return <p className="inv-capacity">Cargando…</p>;
  if (!stock.length) return <p className="inv-empty">Todavía no tienes decoración ni ropa. Las encontrarás en el bazar del pueblo.</p>;
  return (
    <ul className="inv-decor" aria-label="Decoración y ropa">
      {stock.map((s) => {
        const def = getDecor(s.itemId);
        return (
          <li key={s.itemId} data-decor={s.itemId}>
            <DecorIcon id={s.itemId} size={32} />
            <span>
              <strong>{def?.name ?? s.itemId}</strong>
              <small>
                {def?.placement ? `${s.stored} guardad${s.stored === 1 ? 'o' : 'os'} · ${s.placed} colocad${s.placed === 1 ? 'o' : 'os'}` : 'En tu armario'}
              </small>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export function InventorySheet({ onClose }: { onClose: () => void }) {
  const eco = useEconomy();
  const [filter, setFilter] = useState('todo');
  const [part, setPart] = useState<'objetos' | 'decoracion'>('objetos');
  const switcher = (
    <div className="seg inv-switch" role="tablist">
      {(
        [
          ['objetos', 'Objetos'],
          ['decoracion', 'Decoración y ropa'],
        ] as const
      ).map(([id, name]) => (
        <button key={id} type="button" role="tab" aria-selected={part === id} className={part === id ? 'is-on' : ''} onClick={() => setPart(id)}>
          {name}
        </button>
      ))}
    </div>
  );
  if (part === 'decoracion') {
    return (
      <Sheet title="Inventario" onClose={onClose} aside={<Coins value={eco?.coins} />}>
        {switcher}
        <DecorList />
      </Sheet>
    );
  }
  if (!eco) {
    return (
      <Sheet title="Inventario" onClose={onClose} aside={<Coins value={undefined} />}>
        <p className="inv-capacity">Cargando…</p>
      </Sheet>
    );
  }
  const items = eco.items;
  const capacity = eco.capacity;
  const used = slotsUsed(items);
  const free = freeSlots(items, capacity);
  const shown = filterInventory(items, filter);
  const filterName = INVENTORY_FILTERS.find((f) => f.id === filter)?.name ?? '';
  return (
    <Sheet title="Inventario" onClose={onClose} aside={<Coins value={eco.coins} />}>
      {switcher}
      <p className="inv-capacity">
        <strong>
          {used} de {capacity}
        </strong>{' '}
        casillas usadas · {free === 1 ? '1 libre' : `${free} libres`}
      </p>
      <div className="inv-meter" aria-hidden="true">
        <i style={{ width: `${capacity ? Math.round((used / capacity) * 100) : 0}%` }} />
      </div>
      <label className="inv-filter">
        <span>Mostrar</span>
        <select value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Categoría">
          {INVENTORY_FILTERS.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </select>
      </label>
      <ul className="inv-grid" aria-label={filterName}>
        {shown.map((i) => (
          <li key={i.itemId} className="inv-slot" data-item={i.itemId}>
            <ItemIcon id={i.itemId} size={34} />
            <span className="inv-qty">{i.quantity}</span>
            <span className="inv-name">{getItem(i.itemId)?.name ?? i.itemId}</span>
          </li>
        ))}
        {/* Con «Todo», las casillas libres van detrás de las ocupadas, en la misma cuadrícula. */}
        {filter === 'todo' && Array.from({ length: free }, (_, i) => <li key={`libre-${i}`} className="inv-slot is-free" aria-label="Casilla libre" />)}
      </ul>
      {filter !== 'todo' && !shown.length && <p className="inv-empty">No tienes nada de «{filterName}».</p>}
    </Sheet>
  );
}
