// Evolución: estadísticas semanales y mensuales y calendario, solo con datos reales.
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import type { ISODate } from '../../core/types';
import { addDays, compareDays, endOfMonth, isoWeekday, localDay, startOfMonth } from '../../core/habits/dates';
import { WEEKDAY_SHORT } from '../../core/habits/describe';
import { dayDetail, evolution, monthHeat, monthRange, previousRange, rangeStats, weekRange, type Range } from '../../core/habits/stats';
import { GLOBAL_THRESHOLD, globalStreaks } from '../../core/habits/streaks';
import { useCategories, useHabits, useLogs } from '../../data/habitsRepo';
import { useAppStatus } from '../appStatus';
import { ScreenHeader } from './Placeholders';
import { dayLabel } from './HabitDetailScreen';

type Kind = 'week' | 'month';

const short = (d: ISODate, opts: Intl.DateTimeFormatOptions) => new Date(`${d}T12:00:00`).toLocaleDateString('es-ES', opts);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function rangeTitle(r: Range, kind: Kind): string {
  if (kind === 'month') return cap(short(r.start, { month: 'long', year: 'numeric' }));
  return `Semana del ${short(r.start, { day: 'numeric', month: 'short' })} al ${short(r.end, { day: 'numeric', month: 'short' })}`;
}

export function StatsScreen() {
  const habits = useHabits();
  const logs = useLogs();
  const categories = useCategories();
  const { settings } = useAppStatus();
  const nav = useNavigate();
  const ws = settings.weekStartsOn;
  const today = localDay();
  const [kind, setKind] = useState<Kind>('week');
  const [anchor, setAnchor] = useState<ISODate>(today);
  const [calMonth, setCalMonth] = useState<ISODate>(startOfMonth(today));
  const [selected, setSelected] = useState<ISODate | null>(null);
  const [params] = useSearchParams();
  const goTo = params.get('ver');

  const data = useMemo(() => {
    if (!habits || !logs) return null;
    const range = kind === 'week' ? weekRange(anchor, ws) : monthRange(anchor);
    const current = rangeStats(habits, logs, range, today, ws);
    const prev = rangeStats(habits, logs, previousRange(range, kind, ws), today, ws);
    const evo = evolution(habits, logs, kind, kind === 'week' ? 8 : 6, today, ws, anchor);
    return { range, current, prev, evo };
  }, [habits, logs, kind, anchor, today, ws]);

  const global = useMemo(() => (habits && logs ? globalStreaks(habits, logs, today, ws) : null), [habits, logs, today, ws]);
  const ready = !!habits && !!logs;
  useEffect(() => {
    if (ready && goTo === 'constancia') document.getElementById('constancia')?.scrollIntoView({ block: 'start' });
  }, [ready, goTo]);
  // Filtro del calendario: todos los hábitos o los de una categoría ('' = todos, 'none' = sin categoría).
  const [catFilter, setCatFilter] = useState('');
  const calHabits = useMemo(
    () =>
      (habits ?? []).filter((h) =>
        catFilter === '' ? true : catFilter === 'none' ? !h.categoryId || !(categories ?? []).some((c) => c.id === h.categoryId) : h.categoryId === catFilter,
      ),
    [habits, categories, catFilter],
  );
  const heat = useMemo(() => (logs ? monthHeat(calHabits, logs, calMonth) : null), [calHabits, logs, calMonth]);

  if (!data || !heat || !global || !habits || !logs) return null;
  const weeks = (k: number) => `${k} ${k === 1 ? 'semana' : 'semanas'}`;
  const { range, current, prev, evo } = data;
  const isCurrent = compareDays(range.end, today) >= 0;
  const step = (dir: -1 | 1) => {
    const next = dir < 0 ? addDays(range.start, -1) : addDays(range.end, 1);
    if (compareDays(next, today) <= 0) setAnchor(next);
  };
  const prevName = kind === 'week' ? 'la semana anterior' : 'el mes anterior';

  let comparison: string;
  if (current.rate === null || prev.rate === null) comparison = `No hay datos para comparar con ${prevName}.`;
  else {
    const diff = current.rate - prev.rate;
    comparison =
      diff === 0
        ? `Igual que ${prevName} (${prev.rate}%).`
        : `${diff > 0 ? '+' : '−'}${Math.abs(diff)} puntos respecto a ${prevName} (${prev.rate}%).`;
  }

  // Calendario: huecos antes del día 1 según el inicio de semana elegido.
  const first = startOfMonth(calMonth);
  const lead = (isoWeekday(first) - ws + 7) % 7;
  const monthDays: ISODate[] = [];
  for (let d = first; compareDays(d, endOfMonth(calMonth)) <= 0; d = addDays(d, 1)) monthDays.push(d);
  const headers = ws === 1 ? WEEKDAY_SHORT : [WEEKDAY_SHORT[6], ...WEEKDAY_SHORT.slice(0, 6)];
  const detail = selected ? dayDetail(calHabits, logs, selected) : [];
  const hasUncategorized = habits.some((h) => !h.categoryId || !(categories ?? []).some((c) => c.id === h.categoryId));
  const usedCats = (categories ?? []).filter((c) => habits.some((h) => h.categoryId === c.id));


  return (
    <>
      <ScreenHeader title="Evolución" />

      <div className="segmented" role="tablist">
        {(['week', 'month'] as Kind[]).map((k) => (
          <button
            key={k}
            role="tab"
            aria-selected={kind === k}
            className={kind === k ? 'on' : ''}
            onClick={() => {
              setKind(k);
              setAnchor(today);
            }}
          >
            {k === 'week' ? 'Semana' : 'Mes'}
          </button>
        ))}
      </div>

      <div className="period-nav">
        <button aria-label="Periodo anterior" onClick={() => step(-1)}>
          ‹
        </button>
        <span>{rangeTitle(range, kind)}</span>
        <button aria-label="Periodo siguiente" disabled={isCurrent} onClick={() => step(1)}>
          ›
        </button>
      </div>

      <section className="card big-stat">
        {current.rate === null ? (
          <p className="muted">Todavía no hay objetivos que evaluar en este periodo.</p>
        ) : (
          <>
            <strong className="pct">{current.rate}%</strong>
            <span>
              {current.completed} de {current.evaluated} objetivos cumplidos
            </span>
          </>
        )}
        <p className="muted small">{comparison}</p>
        {isCurrent && <p className="muted small">El periodo aún no ha terminado: lo que falta no cuenta como fallo.</p>}
      </section>

      <section className="card">
        <div className="period-nav small-nav">
          <button aria-label="Mes anterior" onClick={() => setCalMonth(startOfMonth(addDays(calMonth, -1)))}>
            ‹
          </button>
          <span>{cap(short(calMonth, { month: 'long', year: 'numeric' }))}</span>
          <button
            aria-label="Mes siguiente"
            disabled={compareDays(endOfMonth(calMonth), today) >= 0}
            onClick={() => setCalMonth(addDays(endOfMonth(calMonth), 1))}
          >
            ›
          </button>
        </div>
        <div className="chips" role="radiogroup" aria-label="Mostrar en el calendario">
          <button role="radio" aria-checked={catFilter === ''} className={`chip ${catFilter === '' ? 'on' : ''}`} onClick={() => setCatFilter('')}>
            Todos
          </button>
          {usedCats.map((c) => (
            <button key={c.id} role="radio" aria-checked={catFilter === c.id} className={`chip ${catFilter === c.id ? 'on' : ''}`} onClick={() => setCatFilter(c.id)}>
              <i className="dot" style={{ background: c.color }} />
              {c.name}
            </button>
          ))}
          {hasUncategorized && (
            <button role="radio" aria-checked={catFilter === 'none'} className={`chip ${catFilter === 'none' ? 'on' : ''}`} onClick={() => setCatFilter('none')}>
              Sin categoría
            </button>
          )}
        </div>
        <div className="cal">
          {headers.map((h) => (
            <span key={h} className="cal-h">
              {h}
            </span>
          ))}
          {Array.from({ length: lead }, (_, i) => (
            <span key={`x${i}`} />
          ))}
          {monthDays.map((d) => {
            const v = heat.get(d)!;
            const future = compareDays(d, today) > 0;
            const level = v.total ? v.done / v.total : 0;
            return (
              <button
                key={d}
                disabled={future}
                className={`cal-d ${selected === d ? 'sel' : ''} ${d === today ? 'today' : ''} ${v.total && level === 1 ? 'full' : ''}`}
                style={v.done > 0 && !future ? { background: `color-mix(in srgb, var(--sage) ${Math.round(25 + level * 65)}%, var(--card))` } : undefined}
                onClick={() => setSelected(selected === d ? null : d)}
                aria-label={`${d}: ${v.done} de ${v.total}`}
              >
                {Number(d.slice(8))}
              </button>
            );
          })}
        </div>
        <p className="muted small">Más verde = más hábitos del día hechos; en blanco, ninguno.</p>

        {selected && (
          <div className="day-detail">
            <h3>{dayLabel(selected, today)}</h3>
            {detail.length === 0 ? (
              <p className="muted small">Ese día no tocaba ningún hábito ni hay registros.</p>
            ) : (
              <ul className="plain-list">
                {detail.map((e) => (
                  <li key={e.habit.id} className="detail-row">
                    <span>
                      {e.done ? '✓ ' : '○ '}
                      {e.habit.name}
                    </span>
                    <small className="muted">
                      {e.log ? `${e.log.amount.toLocaleString('es-ES')} ${e.habit.target.unit === 'veces' && e.log.amount === 1 ? 'vez' : e.habit.target.unit}` : 'sin registrar'}
                    </small>
                  </li>
                ))}
              </ul>
            )}
            <button className="btn secondary" onClick={() => nav(`/habitos?dia=${selected}`)}>
              Corregir este día
            </button>
          </div>
        )}
      </section>

      <section className="card" id="constancia">
        <h2>Constancia general</h2>
        <div className="stat-pair inner">
          <div>
            <strong>{weeks(global.current)}</strong>
            <span>racha actual</span>
          </div>
          <div>
            <strong>{weeks(global.best)}</strong>
            <span>mejor racha</span>
          </div>
        </div>
        <p className="muted small">
          Una semana cuenta cuando cumples al menos el {GLOBAL_THRESHOLD}% de sus objetivos, de todas las frecuencias. La semana
          en curso nunca rompe la racha.
        </p>
      </section>

      <section className="card">
        <h2>{kind === 'week' ? 'Últimas semanas' : 'Últimos meses'}</h2>
        <div className={`evo ${kind === 'week' ? 'with-line' : ''}`} role="img" aria-label="Evolución del cumplimiento">
          {evo.map((e) => {
            const on = e.range.start === range.start;
            return (
              <div key={e.range.start} className={`evo-col ${on ? 'on' : ''} ${kind === 'week' && e.rate !== null && e.rate >= GLOBAL_THRESHOLD ? 'counted' : ''}`}>
                <span className="evo-val">{e.rate === null ? '—' : `${e.rate}%`}</span>
                <span className="evo-track">
                  <span style={{ height: `${e.rate ?? 0}%` }} />
                </span>
                <span className="evo-label">
                  {kind === 'week' ? short(e.range.start, { day: 'numeric', month: 'numeric' }) : short(e.range.start, { month: 'short' })}
                </span>
              </div>
            );
          })}
        </div>
        {kind === 'week' && <p className="muted small">La línea marca el {GLOBAL_THRESHOLD}%: las semanas que la alcanzan cuentan para la racha.</p>}
      </section>
    </>
  );
}
