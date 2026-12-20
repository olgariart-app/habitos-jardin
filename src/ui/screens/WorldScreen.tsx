// Mi mundo: el jardín 3D. El motor (Three.js) se descarga y arranca solo al abrir esta
// pantalla, y al salir de ella se libera toda su memoria. Encima, el saldo y los accesos al
// inventario (una hoja) y a la tienda (a pantalla completa), sin recargar el jardín.
import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { WELCOME_GIFT } from '../../core/game/catalog/economy';
import { itemCount } from '../../core/game/catalog/items';
import { getDB } from '../../data/db';
import { ensureWelcomeGift, useEconomy } from '../../data/game/economyRepo';
import { loadGameView } from '../../game';
import { Dialog } from '../components/Dialog';
import { Coins } from '../world/Coins';
import { BazaarScreen } from '../world/BazaarScreen';
import { InventorySheet } from '../world/InventorySheet';
import { ShopScreen } from '../world/ShopScreen';
import { ScreenHeader } from './Placeholders';

const GameView = lazy(loadGameView);

function BagIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M6 8h12l1 12H5L6 8z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M9 8V6a3 3 0 0 1 6 0v2" fill="none" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}

function ShopIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 9l2-5h12l2 5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M4 9a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path d="M5.5 11.5V20h13v-8.5M10 20v-5h4v5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  );
}

export function WorldScreen() {
  const eco = useEconomy();
  const [open, setOpen] = useState<null | 'inventario' | 'tienda' | 'bazar'>(null);
  const [gift, setGift] = useState(false);
  const close = useCallback(() => setOpen(null), []);
  const openShop = useCallback(() => setOpen('tienda'), []);
  const openBazaar = useCallback(() => setOpen('bazar'), []);

  // Regalo de bienvenida: se entrega una sola vez por partida (la comprobación y la entrega
  // son una misma operación guardada).
  useEffect(() => {
    let alive = true;
    void ensureWelcomeGift(getDB())
      .then((r) => alive && r?.ok && setGift(true))
      .catch((e) => console.error('No se pudo entregar el regalo', e));
    return () => {
      alive = false;
    };
  }, []);

  return (
    <>
      <ScreenHeader
        title="Mi mundo"
        action={
          <div className="world-hud">
            <Coins value={eco?.coins} />
            <button type="button" className="hud-btn" onClick={() => setOpen('inventario')}>
              <BagIcon />
              <span>Inventario</span>
            </button>
            <button type="button" className="hud-btn" onClick={openShop}>
              <ShopIcon />
              <span>Tienda</span>
            </button>
          </div>
        }
      />
      <div className="world-stage">
        <Suspense fallback={<p className="world-loading">Cargando tu jardín…</p>}>
          <GameView onOpenShop={openShop} onOpenBazaar={openBazaar} />
        </Suspense>
      </div>
      {open === 'inventario' && <InventorySheet onClose={close} />}
      {open === 'tienda' && <ShopScreen onClose={close} />}
      {open === 'bazar' && <BazaarScreen onClose={close} />}
      {gift && (
        <Dialog title="¡Regalo de bienvenida!" actions={[{ label: '¡Gracias!', kind: 'primary', onClick: () => setGift(false) }]}>
          <p>Para empezar tu huerto te regalamos:</p>
          <ul className="gift-list">
            <li>
              <Coins value={WELCOME_GIFT.coins} /> monedas
            </li>
            {WELCOME_GIFT.items.map((i) => (
              <li key={i.itemId}>{itemCount(i.itemId, i.quantity)}</li>
            ))}
          </ul>
          <p>Están en tu inventario. Toca una parcela para plantar.</p>
        </Dialog>
      )}
    </>
  );
}
