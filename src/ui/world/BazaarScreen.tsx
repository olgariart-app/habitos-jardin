// Bazar del pueblo: tienda de personalización a pantalla completa, con identidad propia
// (colores del toldo del pueblo) y su propio catálogo: ropa y accesorios del personaje y
// decoración para el jardín, la casa y el restaurante. Solo compra. Lo comprado va a «tu
// colección» (no ocupa casillas del inventario) y no se coloca solo: se coloca desde el modo
// de edición de cada zona. La ropa y los accesorios se compran una vez.
import { useEffect, useState } from 'react';
import { BAZAAR, DECOR_CATEGORIES, getDecor, listDecor, type DecorCategoryId } from '../../core/game/catalog/decor';
import { getDB } from '../../data/db';
import { buyDecoration, useEconomy } from '../../data/game/economyRepo';
import { DecorIcon } from '../../shared/DecorIcon';
import { Coins } from './Coins';

type Note = { kind: 'ok' | 'error'; text: string } | null;

const WHERE: Record<string, string> = { jardin: 'Jardín', 'casa-baja': 'Planta baja', 'casa-loft': 'Loft' };

export function BazaarScreen({ onClose }: { onClose: () => void }) {
  const eco = useEconomy();
  const [cat, setCat] = useState<'todo' | DecorCategoryId>('todo');
  const [selected, setSelected] = useState<string | null>(null);
  const [qty, setQty] = useState(1);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<Note>(null);
  useEffect(() => {
    setQty(1);
    setNote(null);
  }, [selected]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const coins = eco?.coins ?? 0;
  const owned = (id: string) => eco?.owned.find((o) => o.itemId === id)?.quantity ?? 0;
  const offer = selected ? getDecor(selected) : undefined;
  const maxBuy = offer ? (offer.unique ? 1 : Math.max(1, Math.min(20, Math.floor(coins / offer.price)))) : 1;
  const cats = cat === 'todo' ? DECOR_CATEGORIES : DECOR_CATEGORIES.filter((c) => c.id === cat);
  const buy = async () => {
    if (!offer || busy) return;
    setBusy(true);
    try {
      const r = await buyDecoration(getDB(), offer.id, qty);
      setNote(
        r.ok
          ? {
              kind: 'ok',
              text: offer.placement
                ? `Has comprado ${qty === 1 ? `1 ${offer.name.toLowerCase()}` : `${qty} ${offer.plural.toLowerCase()}`}. Colócalo desde «Editar» o «Decorar».`
                : `Ya tienes ${offer.name.toLowerCase()}. Está en tu colección.`,
            }
          : { kind: 'error', text: r.message },
      );
      if (r.ok) setQty(1);
    } catch {
      setNote({ kind: 'error', text: 'No se ha podido guardar. Inténtalo de nuevo.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="shop-screen is-bazaar" role="dialog" aria-modal="true" aria-label="Bazar">
      <header className="shop-top">
        <button type="button" className="shop-back" onClick={onClose} aria-label="Cerrar">
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
            <path d="M11 3L5 9l6 6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span>Pueblo</span>
        </button>
        <h1>{BAZAAR.name}</h1>
        <Coins value={eco?.coins} />
      </header>
      <div className="bazaar-awning" aria-hidden="true" />
      <div className="shop-tabs">
        <div className="shop-families" role="tablist" aria-label="Secciones del bazar">
          {[{ id: 'todo' as const, name: 'Todo' }, ...DECOR_CATEGORIES].map((c) => (
            <button
              key={c.id}
              type="button"
              role="tab"
              aria-selected={cat === c.id}
              className={`chip ${cat === c.id ? 'is-on' : ''}`}
              onClick={() => setCat(c.id)}
            >
              {c.name}
            </button>
          ))}
        </div>
      </div>
      <main className="shop-body">
        {cats.map((c) => (
          <section key={c.id} className="shop-family" aria-label={c.name}>
            <h2>{c.name}</h2>
            <ul className="shop-grid">
              {listDecor()
                .filter((d) => d.category === c.id)
                .map((d) => {
                  const n = owned(d.id);
                  const done = !!d.unique && n > 0;
                  return (
                    <li key={d.id}>
                      <button
                        type="button"
                        className={`shop-card ${selected === d.id ? 'is-on' : ''}`}
                        aria-pressed={selected === d.id}
                        data-decor={d.id}
                        disabled={done}
                        onClick={() => setSelected(d.id)}
                      >
                        <DecorIcon id={d.id} size={48} />
                        <strong>{d.name}</strong>
                        <span className="shop-card-price">
                          <Coins value={d.price} size={14} />
                        </span>
                        <small className="shop-card-have">
                          {done ? 'Comprado' : n ? `Tienes ${n}` : d.placement ? d.placement.scenes.map((s) => WHERE[s] ?? s).join(' · ') : 'Para tu personaje'}
                        </small>
                      </button>
                    </li>
                  );
                })}
            </ul>
          </section>
        ))}
      </main>
      <footer className="shop-bar">
        {offer ? (
          <div className="shop-deal">
            <span className="shop-deal-name">
              <DecorIcon id={offer.id} size={28} />
              {offer.name}
            </span>
            {!offer.unique && (
              <div className="stepper">
                <button type="button" aria-label="Menos" disabled={qty <= 1} onClick={() => setQty(Math.max(1, qty - 1))}>
                  −
                </button>
                <output aria-live="polite">{qty}</output>
                <button type="button" aria-label="Más" disabled={qty >= maxBuy} onClick={() => setQty(Math.min(maxBuy, qty + 1))}>
                  +
                </button>
              </div>
            )}
            <span className="shop-total">
              Total <Coins value={offer.price * qty} size={15} />
            </span>
            <button
              type="button"
              className="btn primary"
              disabled={busy || !eco || offer.price * qty > coins || (!!offer.unique && owned(offer.id) > 0)}
              onClick={() => void buy()}
            >
              Comprar
            </button>
            {offer.price * qty > coins && <p className="shop-note is-error">No tienes monedas suficientes.</p>}
          </div>
        ) : (
          <p className="shop-hint">Elige algo para tu personaje, tu jardín o tu casa. Lo que compres se guarda; lo colocas tú cuando quieras.</p>
        )}
        {note && (
          <p className={`shop-note is-${note.kind}`} role={note.kind === 'error' ? 'alert' : 'status'}>
            {note.text}
          </p>
        )}
      </footer>
    </div>
  );
}
