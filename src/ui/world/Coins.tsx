// Saldo de monedas con su icono.
import { ItemIcon } from '../../shared/ItemIcon';

export function Coins({ value, size = 18 }: { value: number | undefined; size?: number }) {
  return (
    <span className="coins" aria-label={`${value ?? 0} monedas`}>
      <ItemIcon id="monedas" size={size} />
      <b>{value ?? '…'}</b>
    </span>
  );
}
