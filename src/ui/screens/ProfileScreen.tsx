// Perfil: centro de configuración. Una pantalla principal compacta con cinco secciones
// y un submenú para cada una.
import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { DEFAULT_REMINDER_DAYS } from '../../core/backup/reminder';
import { CATEGORY_PALETTE } from '../../core/habits/categories';
import type { Category } from '../../core/types';
import { getDB } from '../../data/db';
import { createCategory, deleteCategory, recolorCategory, renameCategory, useCategories, useHabits } from '../../data/habitsRepo';
import { setSetting } from '../../data/settingsRepo';
import { APP_VERSION, BUILD_TIME, useAppStatus } from '../appStatus';
import { Dialog } from '../components/Dialog';
import { IconBell, IconData, IconPalette, IconTags, IconUser } from '../components/Icons';
import { SubHeader } from '../components/SubHeader';
import { ScreenHeader } from './Placeholders';

const fmtDateTime = (iso: string) =>
  new Date(iso).toLocaleString('es-ES', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

function MenuRow({ to, icon, title, desc }: { to: string; icon: ReactNode; title: string; desc: string }) {
  return (
    <li>
      <Link to={to} className="menu-row">
        <span className="menu-icon">{icon}</span>
        <span className="menu-text">
          <strong>{title}</strong>
          <small>{desc}</small>
        </span>
        <span className="menu-go" aria-hidden="true">
          ›
        </span>
      </Link>
    </li>
  );
}

export function ProfileScreen() {
  const s = useAppStatus();
  const categories = useCategories();
  const name = s.settings.userName;
  return (
    <>
      <ScreenHeader title="Perfil" subtitle={name ? `Hola, ${name}` : undefined} />
      <ul className="menu card">
        <MenuRow to="/perfil/cuenta" icon={<IconUser />} title="Mi perfil" desc="Nombre y día de inicio de la semana" />
        <MenuRow
          to="/perfil/habitos"
          icon={<IconTags />}
          title="Configuración de hábitos"
          desc={`Categorías y colores${categories ? ` · ${categories.length}` : ''}`}
        />
        <MenuRow to="/perfil/notificaciones" icon={<IconBell />} title="Notificaciones" desc="Aviso de copia de seguridad" />
        <MenuRow
          to="/perfil/datos"
          icon={<IconData />}
          title="Datos y copias de seguridad"
          desc={s.lastExportAt ? `Última copia: ${fmtDateTime(s.lastExportAt)}` : 'Aún no has exportado ninguna copia'}
        />
        <MenuRow to="/perfil/apariencia" icon={<IconPalette />} title="Apariencia" desc="Tema de la app" />
      </ul>
      {s.backupDue && (
        <p className="muted small center">
          <Link to="/perfil/datos" className="warn">
            Toca hacer una copia de seguridad
          </Link>
        </p>
      )}
      <p className="muted small center version">
        Versión {APP_VERSION} · {fmtDateTime(BUILD_TIME)}
      </p>
    </>
  );
}

// --- A. Mi perfil ---------------------------------------------------------------

export function ProfileAccountScreen() {
  const s = useAppStatus();
  const db = getDB();
  const [name, setName] = useState('');
  useEffect(() => {
    if (s.loaded) setName(s.settings.userName);
  }, [s.loaded, s.settings.userName]);
  return (
    <>
      <SubHeader title="Mi perfil" />
      <section className="card">
        <label className="field">
          <span>Nombre</span>
          <input
            value={name}
            placeholder="Cómo quieres que te llame la app"
            onChange={(e) => setName(e.target.value)}
            onBlur={() => name.trim() !== s.settings.userName && void setSetting(db, 'userName', name.trim())}
          />
        </label>
        <label className="field inline">
          <span>La semana empieza el</span>
          <select value={s.settings.weekStartsOn} onChange={(e) => void setSetting(db, 'weekStartsOn', Number(e.target.value) as 1 | 7)}>
            <option value={1}>lunes</option>
            <option value={7}>domingo</option>
          </select>
        </label>
        <p className="muted small">El día de inicio se usa en la tira semanal, las estadísticas semanales y las rachas.</p>
      </section>
    </>
  );
}

// --- B. Configuración de hábitos --------------------------------------------------

function ColorPicker({ value, onPick }: { value: string; onPick: (c: string) => void }) {
  return (
    <div className="swatches" role="radiogroup" aria-label="Color">
      {CATEGORY_PALETTE.map((c) => (
        <button
          key={c}
          role="radio"
          aria-checked={c === value}
          aria-label={`Color ${c}`}
          className={`swatch ${c === value ? 'on' : ''}`}
          style={{ background: c }}
          onClick={() => onPick(c)}
        />
      ))}
    </div>
  );
}

function CategoryRow({ c, count, onDelete }: { c: Category; count: number; onDelete: () => void }) {
  const [name, setName] = useState(c.name);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => setName(c.name), [c.name]);
  return (
    <li className="cat-item">
      <div className="cat-row">
        <button className="dot-btn" aria-label={`Cambiar color de ${c.name}`} aria-expanded={open} onClick={() => setOpen(!open)}>
          <i className="dot big-dot" style={{ background: c.color }} />
        </button>
        <input
          value={name}
          aria-label={`Nombre de la categoría ${c.name}`}
          onChange={(e) => setName(e.target.value)}
          onBlur={async () => {
            if (name.trim() === c.name) return;
            try {
              await renameCategory(c.id, name);
              setError(null);
            } catch (e) {
              setError((e as Error).message);
              setName(c.name);
            }
          }}
        />
        <small className="muted cat-count">
          {count} {count === 1 ? 'hábito' : 'hábitos'}
        </small>
        <button className="btn link" onClick={onDelete} aria-label={`Borrar ${c.name}`}>
          Borrar
        </button>
      </div>
      {open && (
        <ColorPicker
          value={c.color}
          onPick={(color) => {
            void recolorCategory(c.id, color);
            setOpen(false);
          }}
        />
      )}
      {error && <p className="form-error">{error}</p>}
    </li>
  );
}

export function ProfileHabitsScreen() {
  const categories = useCategories();
  const habits = useHabits();
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState(CATEGORY_PALETTE[0]);
  const [error, setError] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<Category | null>(null);
  const [moveTo, setMoveTo] = useState<string>('');
  if (!categories || !habits) return null;
  // Se cuentan todos los hábitos de la categoría (también archivados o en pausa), porque se reasignan todos.
  const countOf = (id: string) => habits.filter((h) => h.categoryId === id).length;
  const deleting = toDelete ? countOf(toDelete.id) : 0;

  return (
    <>
      <SubHeader title="Configuración de hábitos" />
      <section className="card">
        <h2>Categorías</h2>
        <p className="muted small">Toca el círculo para cambiar el color y el nombre para editarlo.</p>
        <ul className="plain-list cats">
          {categories.map((c) => (
            <CategoryRow
              key={c.id}
              c={c}
              count={countOf(c.id)}
              onDelete={() => {
                setMoveTo('');
                setToDelete(c);
              }}
            />
          ))}
        </ul>
      </section>

      <section className="card">
        <h2>Nueva categoría</h2>
        <form
          className="inline-new"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await createCategory(newName, undefined, newColor);
              setNewName('');
              setError(null);
            } catch (err) {
              setError((err as Error).message);
            }
          }}
        >
          <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Nombre" aria-label="Nombre de la nueva categoría" />
          <button className="btn primary small-btn">Añadir</button>
        </form>
        <ColorPicker value={newColor} onPick={setNewColor} />
        {error && <p className="form-error">{error}</p>}
      </section>

      {toDelete && (
        <Dialog
          title={`¿Borrar «${toDelete.name}»?`}
          actions={[
            { label: 'Cancelar', onClick: () => setToDelete(null) },
            {
              label: 'Borrar',
              kind: 'danger',
              onClick: () => {
                void deleteCategory(toDelete.id, undefined, moveTo || null);
                setToDelete(null);
              },
            },
          ]}
        >
          {deleting === 0 ? (
            <p>No tiene hábitos. Se borrará solo la categoría.</p>
          ) : (
            <>
              <p className="warn">
                Tiene {deleting} {deleting === 1 ? 'hábito' : 'hábitos'}. No se borrarán: elige a dónde pasan.
              </p>
              <label className="field">
                <span>Pasar sus hábitos a</span>
                <select value={moveTo} onChange={(e) => setMoveTo(e.target.value)} aria-label="Pasar sus hábitos a">
                  <option value="">Sin categoría</option>
                  {categories
                    .filter((c) => c.id !== toDelete.id)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                </select>
              </label>
            </>
          )}
        </Dialog>
      )}
    </>
  );
}

// --- C. Notificaciones --------------------------------------------------------------

export function ProfileNotificationsScreen() {
  const s = useAppStatus();
  return (
    <>
      <SubHeader title="Notificaciones" />
      <section className="card">
        <h2>Aviso de copia de seguridad</h2>
        <p className="muted small">
          Cuando pasan los días elegidos sin exportar una copia, al abrir la app aparece un aviso arriba.
        </p>
        <div className="kv">
          <span>Avisarme cada</span>
          <strong>{s.settings.backupReminderDays ?? DEFAULT_REMINDER_DAYS} días</strong>
        </div>
        <Link className="btn secondary block-btn" to="/perfil/datos">
          Cambiarlo en Datos y copias
        </Link>
      </section>

      <section className="card">
        <h2>Recordatorios de hábitos</h2>
        <p className="muted small">
          Por ahora no hay recordatorios a una hora concreta. Una app web instalada en el iPhone no puede programar avisos
          en el propio teléfono; solo podría recibirlos desde un servidor externo, y preferimos que tus datos no salgan del
          iPhone.
        </p>
        <p className="muted small">
          Si más adelante los quieres, la opción sin servidor es crear una automatización con la app Atajos de Apple.
        </p>
      </section>
    </>
  );
}

// --- E. Apariencia ----------------------------------------------------------------

export const THEMES = [{ id: 'calido', name: 'Cálido', desc: 'Crema, verde salvia y terracota' }] as const;

export function ProfileAppearanceScreen() {
  const s = useAppStatus();
  return (
    <>
      <SubHeader title="Apariencia" />
      <section className="card">
        <h2>Tema</h2>
        <ul className="plain-list">
          {THEMES.map((t) => (
            <li key={t.id} className="theme-row">
              <span className="theme-swatches" aria-hidden="true">
                <i style={{ background: '#f6f1e7' }} />
                <i style={{ background: '#7f9a6e' }} />
                <i style={{ background: '#b5684a' }} />
              </span>
              <span className="menu-text">
                <strong>{t.name}</strong>
                <small>{t.desc}</small>
              </span>
              {s.settings.theme === t.id && <span className="ok small">Predeterminado ✓</span>}
            </li>
          ))}
        </ul>
        <p className="muted small">Más adelante podrás elegir otros temas aquí.</p>
      </section>
    </>
  );
}
