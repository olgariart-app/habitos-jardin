// Lista de todos los hábitos por categoría, y los archivados.
import { Link, useNavigate } from 'react-router';
import type { Habit } from '../../core/types';
import { describeFrequency } from '../../core/habits/describe';
import { openPause } from '../../core/habits/progress';
import { useCategories, useHabits } from '../../data/habitsRepo';

function List({ items }: { items: Habit[] }) {
  return (
    <ul className="plain-list">
      {items.map((h) => (
        <li key={h.id}>
          <Link to={`/habitos/${h.id}`}>
            <strong>{h.name}</strong>
            <small className="muted">{describeFrequency(h)}</small>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function AllHabitsScreen() {
  const habits = useHabits();
  const categories = useCategories();
  const nav = useNavigate();
  if (!habits || !categories) return null;
  const active = habits.filter((h) => !h.archivedAt && !openPause(h));
  const paused = habits.filter((h) => !h.archivedAt && openPause(h));
  const archived = habits.filter((h) => h.archivedAt);
  const groups = [
    ...categories.map((c) => ({ key: c.id, name: c.name, color: c.color, items: active.filter((h) => h.categoryId === c.id) })),
    { key: 'none', name: 'Sin categoría', color: undefined, items: active.filter((h) => !h.categoryId || !categories.some((c) => c.id === h.categoryId)) },
  ].filter((g) => g.items.length > 0);

  return (
    <>
      <header className="screen-header with-back">
        <button className="back" onClick={() => nav(-1)}>
          ‹ Volver
        </button>
        <h1>Todos mis hábitos</h1>
      </header>
      {active.length === 0 && (
        <section className="card empty">
          <p>No tienes hábitos activos.</p>
        </section>
      )}
      {groups.map((g) => (
        <section key={g.key} className="card">
          <h2>
            {g.color && <i className="dot" style={{ background: g.color }} />}
            {g.name}
          </h2>
          <List items={g.items} />
        </section>
      ))}
      {paused.length > 0 && (
        <section className="card">
          <h2>En pausa</h2>
          <p className="muted small">Entra en uno para reanudarlo.</p>
          <List items={paused} />
        </section>
      )}
      {archived.length > 0 && (
        <section className="card">
          <h2>Archivados</h2>
          <p className="muted small">No aparecen en el día a día. Entra en uno para recuperarlo o borrarlo para siempre.</p>
          <List items={archived} />
        </section>
      )}
    </>
  );
}
