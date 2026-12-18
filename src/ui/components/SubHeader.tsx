// Cabecera de los submenús de Perfil, con vuelta a Perfil.
import { useNavigate } from 'react-router';

export function SubHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  const nav = useNavigate();
  return (
    <header className="screen-header with-back">
      <button className="back" onClick={() => nav('/perfil')}>
        ‹ Perfil
      </button>
      <h1>{title}</h1>
      {subtitle && <p>{subtitle}</p>}
    </header>
  );
}
