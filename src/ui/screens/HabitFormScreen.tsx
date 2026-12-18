// Crear o editar un hábito.
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import type { Frequency } from '../../core/types';
import { localDay } from '../../core/habits/dates';
import { WEEKDAY_SHORT, describeFrequency } from '../../core/habits/describe';
import { getDB } from '../../data/db';
import { ensureDefaultCategories } from '../../data/upgradeService';
import { useAppStatus } from '../appStatus';
import { createCategory, createHabit, updateHabit, useCategories, useHabits, validateHabit, type HabitInput } from '../../data/habitsRepo';

type Kind = Frequency['kind'];

const KINDS: { kind: Kind; label: string }[] = [
  { kind: 'daily', label: 'Todos los días' },
  { kind: 'weekdays', label: 'Días concretos de la semana' },
  { kind: 'daysPerWeek', label: 'Varios días por semana' },
  { kind: 'timesPerMonth', label: 'Veces al mes' },
  { kind: 'everyNDays', label: 'Cada cierto número de días' },
];

const UNITS = ['veces', 'minutos', 'horas', 'páginas', 'km', 'vasos'];

function freqFrom(kind: Kind, n: number, days: number[]): Frequency {
  switch (kind) {
    case 'daily':
      return { kind };
    case 'weekdays':
      return { kind, days };
    case 'timesPerMonth':
      return { kind, times: n };
    case 'daysPerWeek':
      return { kind, days: n };
    case 'everyNDays':
      return { kind, n };
    default:
      return { kind: 'daysPerWeek', days: n };
  }
}

export function HabitFormScreen() {
  const { id } = useParams();
  const nav = useNavigate();
  const habits = useHabits();
  const categories = useCategories();
  const { settings } = useAppStatus();
  useEffect(() => {
    // Si no queda ninguna categoría (p. ej. tras borrar todos los datos), vuelven las de serie.
    if (categories && categories.length === 0) void ensureDefaultCategories(getDB());
  }, [categories]);
  const editing = id ? habits?.find((h) => h.id === id) : undefined;

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState<string>('');
  const [kind, setKind] = useState<Kind>('daily');
  const [n, setN] = useState(3);
  const [days, setDays] = useState<number[]>([1, 3, 5]);
  const [amount, setAmount] = useState(1);
  const [unit, setUnit] = useState('veces');
  const [customUnit, setCustomUnit] = useState('');
  const [startDate, setStartDate] = useState(localDay());
  const [newCat, setNewCat] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(!id);

  useEffect(() => {
    if (!editing || loaded) return;
    setName(editing.name);
    setDescription(editing.description);
    setCategoryId(editing.categoryId ?? '');
    const f = editing.frequency;
    setKind(f.kind);
    if (f.kind === 'weekdays') setDays(f.days);
    if (f.kind === 'timesPerMonth') setN(f.times);
    if (f.kind === 'daysPerWeek') setN(f.days);
    if (f.kind === 'everyNDays') setN(f.n);
    setAmount(editing.target.amount);
    if (UNITS.includes(editing.target.unit)) setUnit(editing.target.unit);
    else {
      setUnit('otra');
      setCustomUnit(editing.target.unit);
    }
    setStartDate(editing.startDate);
    setLoaded(true);
  }, [editing, loaded]);

  if (id && !loaded) return null;

  const input: HabitInput = {
    name,
    description,
    categoryId: categoryId || null,
    frequency: freqFrom(kind, n, [...days].sort()),
    target: { amount, unit: unit === 'otra' ? customUnit.trim() : unit },
    startDate,
  };

  const save = async () => {
    const err = validateHabit(input);
    if (err) return setError(err);
    try {
      if (editing) await updateHabit(editing.id, input, undefined, settings.weekStartsOn);
      else await createHabit(input);
      nav(editing ? `/habitos/${editing.id}` : '/habitos', { replace: true });
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const nLabel = kind === 'everyNDays' ? 'Cada cuántos días' : kind === 'daysPerWeek' ? 'Días por semana' : 'Veces al mes';
  const ruleChanged =
    !!editing && (JSON.stringify(editing.frequency) !== JSON.stringify(input.frequency) || editing.target.amount !== input.target.amount || editing.target.unit !== input.target.unit);

  return (
    <>
      <header className="screen-header with-back">
        <button className="back" onClick={() => nav(-1)}>
          ‹ Volver
        </button>
        <h1>{editing ? 'Editar hábito' : 'Nuevo hábito'}</h1>
      </header>

      <section className="card form">
        <label className="field">
          <span>Nombre</span>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Por ejemplo: Leer" maxLength={60} />
        </label>
        <label className="field">
          <span>Descripción (opcional)</span>
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} maxLength={300} />
        </label>
        <label className="field">
          <span>Categoría</span>
          {newCat === null ? (
            <select
              value={categoryId}
              onChange={(e) => (e.target.value === '__nueva' ? setNewCat('') : setCategoryId(e.target.value))}
            >
              <option value="">Sin categoría</option>
              {categories?.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
              <option value="__nueva">+ Nueva categoría…</option>
            </select>
          ) : (
            <span className="inline-new">
              <input autoFocus value={newCat} onChange={(e) => setNewCat(e.target.value)} placeholder="Nombre de la categoría" />
              <button
                className="btn primary small-btn"
                onClick={async () => {
                  try {
                    setCategoryId(await createCategory(newCat));
                    setNewCat(null);
                  } catch (e) {
                    setError((e as Error).message);
                  }
                }}
              >
                Crear
              </button>
              <button className="btn secondary small-btn" onClick={() => setNewCat(null)}>
                ✕
              </button>
            </span>
          )}
        </label>
      </section>

      <section className="card form">
        <h2>Frecuencia</h2>
        <div className="choices">
          {KINDS.map((k) => (
            <button key={k.kind} className={`choice ${kind === k.kind ? 'on' : ''}`} onClick={() => setKind(k.kind)}>
              {k.label}
            </button>
          ))}
        </div>
        {kind === 'weekdays' && (
          <div className="weekdays">
            {WEEKDAY_SHORT.map((d, i) => {
              const v = i + 1;
              const on = days.includes(v);
              return (
                <button key={d} className={`wd ${on ? 'on' : ''}`} onClick={() => setDays(on ? days.filter((x) => x !== v) : [...days, v])}>
                  {d}
                </button>
              );
            })}
          </div>
        )}
        {kind !== 'daily' && kind !== 'weekdays' && (
          <label className="field inline">
            <span>{nLabel}</span>
            <input type="number" inputMode="numeric" min={1} value={n} onChange={(e) => setN(Number(e.target.value))} className="num" />
          </label>
        )}
        <label className="field inline">
          <span>{kind === 'daily' || kind === 'weekdays' ? 'Objetivo cada día' : 'Cuenta como hecho con'}</span>
          <span className="amount">
            <input type="number" inputMode="decimal" min={1} value={amount} onChange={(e) => setAmount(Number(e.target.value))} className="num" />
            <select value={unit} onChange={(e) => setUnit(e.target.value)}>
              {UNITS.map((u) => (
                <option key={u}>{u}</option>
              ))}
              <option value="otra">otra…</option>
            </select>
          </span>
        </label>
        {unit === 'otra' && (
          <label className="field">
            <span>Unidad</span>
            <input value={customUnit} onChange={(e) => setCustomUnit(e.target.value)} placeholder="Por ejemplo: ejercicios" />
          </label>
        )}
        <label className="field inline">
          <span>Empieza el</span>
          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
        </label>
        {!validateHabit(input) && <p className="preview">Resumen: {describeFrequency(input)}</p>}
        {ruleChanged && (
          <p className="muted small">
            El cambio se aplica desde el principio del periodo actual. Los periodos anteriores se siguen calculando con la
            regla que tenían, así tus estadísticas y rachas pasadas no cambian.
          </p>
        )}
      </section>

      {error && <p className="form-error">{error}</p>}

      <div className="form-actions">
        <button className="btn primary" onClick={() => void save()}>
          {editing ? 'Guardar cambios' : 'Crear hábito'}
        </button>
      </div>
    </>
  );
}
