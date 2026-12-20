// Inventario: una casilla por tipo de objeto, con su icono, nombre y cantidad; casillas
// usadas, capacidad y casillas libres. Un selector filtra por categoría («Todo» los muestra
// todos juntos). Solo consulta: no cambia nada.
import { useState } from 'react';
import { ITEM_CATEGORIES, getItem } from '../../core/game/catalog/items';
import { freeSlots, slotsUsed } from '../../core/game/inventory';
import type { InventoryItem } from '../../core/game/types';
import { useEconomy } from '../../data/game/economyRepo';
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

export function InventorySheet({ onClose }: { onClose: () => void }) {
  const eco = useEconomy();
  const [filter, setFilter] = useState('todo');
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
