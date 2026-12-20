// Inventario: objetos agrupados por categoría (una casilla por tipo de objeto, con su
// cantidad), casillas usadas y libres. Solo consulta: no cambia nada.
import { ITEM_CATEGORIES, getItem } from '../../core/game/catalog/items';
import { freeSlots, slotsUsed } from '../../core/game/inventory';
import { useEconomy } from '../../data/game/economyRepo';
import { ItemIcon } from '../../shared/ItemIcon';
import { Sheet } from '../components/Sheet';
import { Coins } from './Coins';

export function InventorySheet({ onClose }: { onClose: () => void }) {
  const eco = useEconomy();
  if (!eco) {
    return (
      <Sheet title="Inventario" onClose={onClose} aside={<Coins value={undefined} />}>
        <p className="inv-capacity">Cargando…</p>
      </Sheet>
    );
  }
  const items = eco?.items ?? [];
  const capacity = eco?.capacity ?? 0;
  const used = slotsUsed(items);
  const free = freeSlots(items, capacity);
  return (
    <Sheet title="Inventario" onClose={onClose} aside={<Coins value={eco?.coins} />}>
      <p className="inv-capacity">
        <strong>
          {used} de {capacity}
        </strong>{' '}
        casillas usadas · {free === 1 ? '1 libre' : `${free} libres`}
      </p>
      <div className="inv-meter" aria-hidden="true">
        <i style={{ width: `${capacity ? Math.round((used / capacity) * 100) : 0}%` }} />
      </div>
      {ITEM_CATEGORIES.map((cat) => {
        const rows = items.filter((i) => (getItem(i.itemId)?.category ?? 'otros') === cat.id);
        return (
          <section key={cat.id} className="inv-section" aria-label={cat.name}>
            <h3>{cat.name}</h3>
            {rows.length ? (
              <ul className="inv-grid">
                {rows.map((i) => (
                  <li key={i.itemId} className="inv-slot" data-item={i.itemId}>
                    <ItemIcon id={i.itemId} size={34} />
                    <span className="inv-qty">{i.quantity}</span>
                    <span className="inv-name">{getItem(i.itemId)?.name ?? i.itemId}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="inv-empty">Nada todavía.</p>
            )}
          </section>
        );
      })}
      <section className="inv-section" aria-label="Casillas libres">
        <h3>Casillas libres</h3>
        <ul className="inv-grid is-free" aria-label={`${free} casillas libres`}>
          {Array.from({ length: free }, (_, i) => (
            <li key={i} className="inv-slot is-free" />
          ))}
        </ul>
      </section>
    </Sheet>
  );
}
