// Tienda a pantalla completa, con dos apartados: Comprar (catálogo completo, con lo que llegará
// bloqueado) y Vender (lo recogido). Todo sale del catálogo central: un producto nuevo aparece
// aquí sin tocar esta pantalla. La operación la hace data/game/economyRepo en una sola
// transacción. Cerrar o cambiar de apartado no cambia nada. Se abre por el id de la tienda,
// así podrá abrirse también desde un edificio o un personaje.
import { useEffect, useMemo, useState } from 'react';
import { PRODUCT_FAMILIES, catalogOf, getShop, sellPriceOf, sellableItems, type CatalogEntry } from '../../core/game/catalog/economy';
import { getItem, itemCount } from '../../core/game/catalog/items';
import { canAdd, quantityOf } from '../../core/game/inventory';
import { getDB } from '../../data/db';
import { buyItem, sellItem, useEconomy } from '../../data/game/economyRepo';
import { FamilyIcon, ItemIcon } from '../../shared/ItemIcon';
import { Coins } from './Coins';

type Note = { kind: 'ok' | 'error'; text: string } | null;

/** Familia de la tienda a la que pertenece un objeto del inventario. */
export const familyOfItem = (itemId: string) =>
  getItem(itemId)?.category === 'semillas' ? 'semillas' : getItem(itemId)?.category === 'cosechas' ? 'cultivos' : 'otros';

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

function LockIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
      <rect x="3" y="7" width="10" height="7" rx="1.5" fill="currentColor" />
      <path d="M5 7V5a3 3 0 0 1 6 0v2" fill="none" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

export function ShopScreen({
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
  const catalog = useMemo(() => catalogOf(shopId, familyOfItem), [shopId]);
  const [tab, setTab] = useState<'comprar' | 'vender'>(initialTab);
  const [family, setFamily] = useState('todo');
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
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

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

  const offer =
    tab === 'comprar'
      ? catalog.find((e): e is Extract<CatalogEntry, { status: 'disponible' }> => e.status === 'disponible' && e.itemId === selected)
      : undefined;
  const sellPrice = tab === 'vender' && selected ? sellPriceOf(selected) : undefined;
  const have = selected ? quantityOf(items, selected) : 0;
  const maxBuy = offer ? Math.max(1, Math.floor(coins / offer.price)) : 1;
  const fits = offer && eco ? canAdd(items, [{ itemId: offer.itemId, quantity: 1 }], eco.capacity) : true;
  const families = PRODUCT_FAMILIES.filter((f) => catalog.some((e) => e.family === f.id));
  const visibleFamilies = family === 'todo' ? families : families.filter((f) => f.id === family);

  return (
    <div className="shop-screen" role="dialog" aria-modal="true" aria-label="Tienda">
      <header className="shop-top">
        <button type="button" className="shop-back" onClick={onClose} aria-label="Cerrar">
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
            <path d="M11 3L5 9l6 6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span>Jardín</span>
        </button>
        <h1>{shop?.name ?? 'Tienda'}</h1>
        <Coins value={eco?.coins} />
      </header>

      <div className="shop-tabs">
        <div className="seg" role="tablist">
          {(['comprar', 'vender'] as const).map((t) => (
            <button key={t} type="button" role="tab" aria-selected={tab === t} className={tab === t ? 'is-on' : ''} onClick={() => setTab(t)}>
              {t === 'comprar' ? 'Comprar' : 'Vender'}
            </button>
          ))}
        </div>
        {tab === 'comprar' && (
          <div className="shop-families" role="tablist" aria-label="Familias de productos">
            {[{ id: 'todo', name: 'Todo' }, ...families].map((f) => (
              <button
                key={f.id}
                type="button"
                role="tab"
                aria-selected={family === f.id}
                className={`chip ${family === f.id ? 'is-on' : ''}`}
                onClick={() => setFamily(f.id)}
              >
                {f.name}
              </button>
            ))}
          </div>
        )}
      </div>

      <main className="shop-body">
        {tab === 'comprar' &&
          visibleFamilies.map((f) => (
            <section key={f.id} className="shop-family" aria-label={f.name}>
              <h2>{f.name}</h2>
              <ul className="shop-grid">
                {catalog
                  .filter((e) => e.family === f.id)
                  .map((e) =>
                    e.status === 'disponible' ? (
                      <li key={e.id}>
                        <button
                          type="button"
                          className={`shop-card ${selected === e.itemId ? 'is-on' : ''}`}
                          aria-pressed={selected === e.itemId}
                          data-product={e.itemId}
                          onClick={() => setSelected(e.itemId)}
                        >
                          <ItemIcon id={e.itemId} size={48} />
                          <strong>{getItem(e.itemId)?.name ?? e.itemId}</strong>
                          <span className="shop-card-price">
                            <Coins value={e.price} size={14} /> <small>/ud.</small>
                          </span>
                          <small className="shop-card-have">Tienes {quantityOf(items, e.itemId)}</small>
                        </button>
                      </li>
                    ) : (
                      <li key={e.id}>
                        <div className="shop-card is-locked" aria-disabled="true" data-product={e.id} aria-label={`${e.name}: próximamente`}>
                          <span className="shop-lock">
                            <LockIcon />
                          </span>
                          <FamilyIcon id={e.family} size={48} />
                          <strong>{e.name}</strong>
                          <small>Próximamente</small>
                        </div>
                      </li>
                    ),
                  )}
              </ul>
            </section>
          ))}

        {tab === 'vender' && (
          <section className="shop-family" aria-label="Lo que puedes vender">
            <h2>Cultivos y frutas</h2>
            <ul className="shop-grid">
              {sellableItems().map((id) => {
                const n = quantityOf(items, id);
                return (
                  <li key={id}>
                    <button
                      type="button"
                      className={`shop-card ${selected === id ? 'is-on' : ''}`}
                      aria-pressed={selected === id}
                      disabled={n < 1}
                      data-product={id}
                      onClick={() => setSelected(id)}
                    >
                      <ItemIcon id={id} size={48} />
                      <strong>{getItem(id)?.name ?? id}</strong>
                      <span className="shop-card-price">
                        <Coins value={sellPriceOf(id)} size={14} /> <small>/ud.</small>
                      </span>
                      <small className="shop-card-have">{n ? `Tienes ${n}` : 'No tienes'}</small>
                    </button>
                  </li>
                );
              })}
            </ul>
            {sellableItems().every((id) => quantityOf(items, id) < 1) && !note && (
              <p className="shop-hint">Todavía no tienes nada que vender. Recoge zanahorias o fresas maduras de tus parcelas.</p>
            )}
          </section>
        )}
      </main>

      <footer className="shop-bar">
        {tab === 'comprar' && offer && (
          <div className="shop-deal">
            <span className="shop-deal-name">
              <ItemIcon id={offer.itemId} size={28} />
              {getItem(offer.itemId)?.name}
            </span>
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
            <span className="shop-deal-name">
              <ItemIcon id={selected} size={28} />
              {getItem(selected)?.name}
            </span>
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

        {tab === 'comprar' && !selected && <p className="shop-hint">Elige un producto disponible.</p>}
        {tab === 'vender' && !selected && sellableItems().some((id) => quantityOf(items, id) > 0) && <p className="shop-hint">Elige qué quieres vender.</p>}

        {note && (
          <p className={`shop-note is-${note.kind}`} role={note.kind === 'error' ? 'alert' : 'status'}>
            {note.text}
          </p>
        )}
      </footer>
    </div>
  );
}
