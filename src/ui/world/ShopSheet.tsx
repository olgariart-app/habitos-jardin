// Tienda con dos apartados: Comprar (semillas) y Vender (lo recogido). Los precios salen del
// catálogo central; la operación la hace data/game/economyRepo en una sola transacción.
// Cerrar o cambiar de apartado no cambia nada. La tienda se abre por su id, así podrá
// abrirse también desde un edificio o un personaje.
import { useEffect, useState } from 'react';
import { getShop, sellPriceOf, sellableItems } from '../../core/game/catalog/economy';
import { getItem, itemCount } from '../../core/game/catalog/items';
import { canAdd, quantityOf } from '../../core/game/inventory';
import { getDB } from '../../data/db';
import { buyItem, sellItem, useEconomy } from '../../data/game/economyRepo';
import { ItemIcon } from '../../shared/ItemIcon';
import { Sheet } from '../components/Sheet';
import { Coins } from './Coins';

type Note = { kind: 'ok' | 'error'; text: string } | null;

function Stepper({ value, max, onChange }: { value: number; max: number; onChange: (n: number) => void }) {
  return (
    <div className="stepper">
      <button type="button" aria-label="Menos" disabled={value <= 1} onClick={() => onChange(Math.max(1, value - 1))}>
        −
      </button>
      <output aria-live="polite">{value}</output>
      <button type="button" aria-label="Más" disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))}>
        +
      </button>
    </div>
  );
}

export function ShopSheet({
  shopId = 'semillas',
  onClose,
  initialTab = 'comprar',
}: {
  shopId?: string;
  onClose: () => void;
  initialTab?: 'comprar' | 'vender';
}) {
  const eco = useEconomy();
  const shop = getShop(shopId);
  const [tab, setTab] = useState<'comprar' | 'vender'>(initialTab);
  const [selected, setSelected] = useState<string | null>(null);
  const [qty, setQty] = useState(1);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<Note>(null);

  // Al cambiar de apartado o de producto, cantidad 1 y sin avisos.
  useEffect(() => {
    setQty(1);
    setNote(null);
  }, [tab, selected]);
  useEffect(() => setSelected(null), [tab]);

  const coins = eco?.coins ?? 0;
  const items = eco?.items ?? [];
  const run = async (action: () => ReturnType<typeof buyItem>, ok: string) => {
    if (busy) return;
    setBusy(true);
    try {
      const r = await action();
      setNote(r.ok ? { kind: 'ok', text: ok } : { kind: 'error', text: r.message });
      if (r.ok) setQty(1);
    } catch {
      setNote({ kind: 'error', text: 'No se ha podido guardar. Inténtalo de nuevo.' });
    } finally {
      setBusy(false);
    }
  };

  const offer = tab === 'comprar' ? shop?.offers.find((o) => o.itemId === selected) : undefined;
  const sellPrice = tab === 'vender' && selected ? sellPriceOf(selected) : undefined;
  const have = selected ? quantityOf(items, selected) : 0;
  const maxBuy = offer ? Math.max(1, Math.floor(coins / offer.price)) : 1;
  const fits = offer && eco ? canAdd(items, [{ itemId: offer.itemId, quantity: 1 }], eco.capacity) : true;

  return (
    <Sheet title={shop?.name ? `Tienda · ${shop.name}` : 'Tienda'} onClose={onClose} aside={<Coins value={eco?.coins} />}>
      <div className="seg" role="tablist">
        {(['comprar', 'vender'] as const).map((t) => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} className={tab === t ? 'is-on' : ''} onClick={() => setTab(t)}>
            {t === 'comprar' ? 'Comprar' : 'Vender'}
          </button>
        ))}
      </div>

      <ul className="shop-list">
        {(tab === 'comprar'
          ? (shop?.offers ?? []).map((o) => ({ itemId: o.itemId, price: o.price }))
          : sellableItems().map((id) => ({ itemId: id, price: sellPriceOf(id)! }))
        ).map((row) => {
          const n = quantityOf(items, row.itemId);
          const disabled = tab === 'vender' && n < 1;
          return (
            <li key={row.itemId}>
              <button
                type="button"
                className={`shop-row ${selected === row.itemId ? 'is-on' : ''}`}
                aria-pressed={selected === row.itemId}
                disabled={disabled}
                onClick={() => setSelected(row.itemId)}
              >
                <ItemIcon id={row.itemId} size={36} />
                <span className="shop-name">
                  <strong>{getItem(row.itemId)?.name ?? row.itemId}</strong>
                  <small>{tab === 'comprar' ? `Tienes ${n}` : n ? `Tienes ${n}` : 'No tienes'}</small>
                </span>
                <span className="shop-price">
                  <Coins value={row.price} size={15} />
                  <small>/ud.</small>
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      {tab === 'comprar' && offer && (
        <div className="shop-deal">
          <Stepper value={qty} max={maxBuy} onChange={setQty} />
          <span className="shop-total">
            Total <Coins value={offer.price * qty} size={15} />
          </span>
          <button
            type="button"
            className="btn primary"
            disabled={busy || !eco || offer.price * qty > coins || !fits}
            onClick={() => void run(() => buyItem(getDB(), shopId, offer.itemId, qty), `Has comprado ${itemCount(offer.itemId, qty)}.`)}
          >
            Comprar
          </button>
          {offer.price > coins && <p className="shop-note is-error">No tienes monedas suficientes.</p>}
          {!fits && !note && <p className="shop-note is-error">No queda espacio en el inventario. Vende algo para hacer sitio.</p>}
        </div>
      )}

      {tab === 'vender' && selected && sellPrice !== undefined && have > 0 && (
        <div className="shop-deal">
          <Stepper value={Math.min(qty, have)} max={have} onChange={setQty} />
          <button type="button" className="btn link" onClick={() => setQty(have)} disabled={qty >= have}>
            Todo ({have})
          </button>
          <span className="shop-total">
            Recibes <Coins value={sellPrice * Math.min(qty, have)} size={15} />
          </span>
          <button
            type="button"
            className="btn primary"
            disabled={busy}
            onClick={() => {
              const n = Math.min(qty, have);
              void run(() => sellItem(getDB(), selected, n), `Has vendido ${itemCount(selected, n)} por ${sellPrice * n} monedas.`);
            }}
          >
            Vender
          </button>
        </div>
      )}

      {tab === 'vender' && sellableItems().every((id) => quantityOf(items, id) < 1) && !note && (
        <p className="shop-hint">Todavía no tienes nada que vender. Recoge zanahorias o fresas maduras de tus parcelas.</p>
      )}
      {tab === 'comprar' && !selected && <p className="shop-hint">Elige un producto.</p>}
      {tab === 'vender' && !selected && sellableItems().some((id) => quantityOf(items, id) > 0) && <p className="shop-hint">Elige qué quieres vender.</p>}

      {note && (
        <p className={`shop-note is-${note.kind}`} role={note.kind === 'error' ? 'alert' : 'status'}>
          {note.text}
        </p>
      )}
    </Sheet>
  );
}
