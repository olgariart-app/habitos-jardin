// Gestión de categorías: renombrar y borrar (los hábitos quedan «Sin categoría»).
import { useState } from 'react';
import type { Category } from '../../core/types';
import { createCategory, deleteCategory, renameCategory, useCategories, useHabits } from '../../data/habitsRepo';
import { Dialog } from './Dialog';

function CategoryRow({ c, count, onDelete }: { c: Category; count: number; onDelete: () => void }) {
  const [name, setName] = useState(c.name);
  return (
    <li className="cat-row">
      <i className="dot" style={{ background: c.color }} />
      <input
        value={name}
        aria-label="Nombre de la categoría"
        onChange={(e) => setName(e.target.value)}
        onBlur={() => {
          if (!name.trim()) setName(c.name);
          else if (name.trim() !== c.name) void renameCategory(c.id, name);
        }}
      />
      <small className="muted">{count}</small>
      <button className="btn link" onClick={onDelete} aria-label={`Borrar ${c.name}`}>
        Borrar
      </button>
    </li>
  );
}

export function CategoriesCard() {
  const categories = useCategories();
  const habits = useHabits();
  const [newName, setNewName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<Category | null>(null);
  if (!categories || !habits) return null;
  const countOf = (id: string) => habits.filter((h) => h.categoryId === id && !h.archivedAt).length;

  return (
    <section className="card">
      <h2>Categorías</h2>
      {categories.length === 0 ? (
        <p className="muted small">Aún no hay categorías. También puedes crearlas al crear un hábito.</p>
      ) : (
        <ul className="plain-list">
          {categories.map((c) => (
            <CategoryRow key={c.id} c={c} count={countOf(c.id)} onDelete={() => setToDelete(c)} />
          ))}
        </ul>
      )}
      <form
        className="inline-new"
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            await createCategory(newName);
            setNewName('');
            setError(null);
          } catch (err) {
            setError((err as Error).message);
          }
        }}
      >
        <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Nueva categoría" />
        <button className="btn secondary small-btn">Añadir</button>
      </form>
      {error && <p className="form-error">{error}</p>}

      {toDelete && (
        <Dialog
          title={`¿Borrar «${toDelete.name}»?`}
          actions={[
            { label: 'Cancelar', onClick: () => setToDelete(null) },
            {
              label: 'Borrar',
              kind: 'danger',
              onClick: () => {
                void deleteCategory(toDelete.id);
                setToDelete(null);
              },
            },
          ]}
        >
          <p>Sus hábitos no se borran: pasan a «Sin categoría».</p>
        </Dialog>
      )}
    </section>
  );
}
