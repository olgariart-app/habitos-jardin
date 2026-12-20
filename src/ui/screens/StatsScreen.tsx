// Evolución: resumen de la semana o el mes, desglose por tipo de objetivo y calendario de actividad.
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import type { ISODate } from '../../core/types';
import { addDays, compareDays, isoWeekday, localDay } from '../../core/habits/dates';
import { WEEKDAY_SHORT } from '../../core/habits/describe';
import { dayActivity, heatLevel, monthRange, periodSummary, previousRange, weekRange, type DayItem, type GoalGroup, type Range } from '../../core/habits/stats';
import { GLOBAL_THRESHOLD, globalStreaks } from '../../core/habits/streaks';
import { useCategories, useHabits, useLogs } from '../../data/habitsRepo';
import { useAppStatus } from '../appStatus';
import { ScreenHeader } from './Placeholders';
import { dayLabel } from './HabitDetailScreen';

type Kind = 'week' | 'month';

const short = (d: ISODate, opts: Intl.DateTimeFormatOptions) => new Date(`${d}T12:00:00`).toLocaleDateString('es-ES', opts);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const num = (n: number) => n.toLocaleString('es-ES');
const inRange = (d: ISODate, r: Range) => compareDays(d, r.start) >= 0 && compareDays(d, r.end) <= 0;

function rangeTitle(r: Range, kind: Kind): string {
  if (kind === 'month') return cap(short(r.start, { month: 'long', year: 'numeric' }));
  return `Semana del ${short(r.start, { day: 'numeric', month: 'short' })} al ${short(r.end, { day: 'numeric', month: 'short' })}`;
}

const GROUP_LABEL: Record<GoalGroup, string> = {
  daily: 'Diarios',
  weekly: 'Semanales',
  monthly: 'Mensuales',
  interval: 'Cada X días',
};

function phrase(rate: number | null): string {
  if (rate === null) return 'Todavía no hay objetivos que evaluar en este periodo.';
  if (rate >= 80) return 'Muy buena constancia.';
  if (rate >= 50) return 'Vas por buen camino.';
  return 'Cada paso cuenta.';
}

/** Texto de cada hábito en el detalle del día. */
function itemText(i: DayItem): string {
  if (i.type === 'due') {
    if (i.target === 1 && i.unit === 'veces') return i.done ? 'Hecho' : 'Pendiente';
    return `${num(i.amount)} de ${num(i.target)} ${i.unit}`;
  }
  if (!i.done) return `${num(i.amount)} de ${num(i.target)} ${i.unit} (sesión sin completar)`;
  const p = i.period!;
  const when = p.kind === 'timesPerMonth' ? 'ese mes' : p.kind === 'everyNDays' ? 'en ese intervalo' : 'esa semana';
  return p.value > p.goal ? `Sesión ${p.value} ${when} (objetivo de ${p.goal} ya cumplido)` : `Sesión ${p.value} de ${p.goal} ${when}`;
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
  const [selected, setSelected] = useState<ISODate | null>(null);
  const [params] = useSearchParams();
  const goTo = params.get('ver');

  const range = kind === 'week' ? weekRange(anchor, ws) : monthRange(anchor);

  const data = useMemo(() => {
    if (!habits || !logs) return null;
    const current = periodSummary(habits, logs, range, kind, today, ws);
    const prev = periodSummary(habits, logs, previousRange(range, kind, ws), kind, today, ws);
    return { current, prev };
  }, [habits, logs, kind, range.start, today, ws]);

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

  // Días del calendario: los 7 de la semana o el mes completo.
  const days = useMemo(() => {
    const out: ISODate[] = [];
    for (let d = range.start; compareDays(d, range.end) <= 0; d = addDays(d, 1)) out.push(d);
    return out;
  }, [range.start, range.end]);
  const activity = useMemo(() => (logs ? new Map(days.map((d) => [d, dayActivity(calHabits, logs, d, today, ws)])) : null), [days, calHabits, logs, today, ws]);

  if (!data || !activity || !global || !habits || !logs) return null;
  const weeks = (k: number) => `${k} ${k === 1 ? 'semana' : 'semanas'}`;
  const { current, prev } = data;
  const total = current.total;
  const isCurrent = compareDays(range.end, today) >= 0;
  const step = (dir: -1 | 1) => {
    const next = dir < 0 ? addDays(range.start, -1) : addDays(range.end, 1);
    if (compareDays(next, today) <= 0) {
      setAnchor(next);
      setSelected(null);
    }
  };
  const prevName = kind === 'week' ? 'la semana anterior' : 'el mes anterior';

  let comparison: string | null = null;
  if (total.rate !== null && prev.total.rate !== null) {
    const diff = total.rate - prev.total.rate;
    comparison =
      diff === 0
        ? `Igual que ${prevName} (${prev.total.rate}%).`
        : `${Math.abs(diff)} ${Math.abs(diff) === 1 ? 'punto' : 'puntos'} ${diff > 0 ? 'más' : 'menos'} que ${prevName} (${prev.total.rate}%).`;
  }

  const groups: GoalGroup[] = kind === 'week' ? ['daily', 'weekly'] : ['daily', 'weekly', 'monthly'];
  if (current.groups.interval.evaluated > 0) groups.push('interval');

  // Día seleccionado: el que toques o, si no, hoy cuando está dentro del periodo.
  const day = selected && inRange(selected, range) ? selected : inRange(today, range) ? today : null;
  const detail = day ? activity.get(day)! : null;

  const lead = kind === 'month' ? (isoWeekday(range.start) - ws + 7) % 7 : 0;
  const headers = ws === 1 ? WEEKDAY_SHORT : [WEEKDAY_SHORT[6], ...WEEKDAY_SHORT.slice(0, 6)];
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
              setSelected(null);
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

      <section className="card big-stat evo-summary">
        {total.rate !== null && (
          <>
            <strong className="pct">{total.rate}%</strong>
            <span className="evo-sub">de cumplimiento</span>
            <span>
              {total.completed} de {total.evaluated} objetivos cumplidos
            </span>
            <span className="bar big">
              <span style={{ width: `${total.rate}%` }} />
            </span>
          </>
        )}
        <p className="evo-phrase">{phrase(total.rate)}</p>
        {current.open && <p className="muted small">{kind === 'week' ? 'Semana aún en curso' : 'Mes aún en curso'}: lo que falta no cuenta como fallo.</p>}
        {comparison && <p className="muted small evo-compare">{comparison}</p>}

        <ul className="plain-list evo-groups" aria-label="Desglose por tipo de objetivo">
          {groups.map((g) => {
            const t = current.groups[g];
            return (
              <li key={g} className="evo-group">
                <span>{GROUP_LABEL[g]}</span>
                <span className="muted">{t.evaluated === 0 ? 'Sin objetivos' : `${t.completed} de ${t.evaluated}`}</span>
                <strong>{t.rate === null ? '—' : `${t.rate}%`}</strong>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="card">
        <div className="chips" role="radiogroup" aria-label="Mostrar en el calendario">
          <button role="radio" aria-checked={catFilter === ''} className={`chip ${catFilter === '' ? 'on' : ''}`} onClick={() => setCatFilter('')}>
            Todos
          </button>
          {usedCats.map((c) => (
            <button
              key={c.id}
              role="radio"
              aria-checked={catFilter === c.id}
              className={`chip ${catFilter === c.id ? 'on' : ''}`}
              onClick={() => setCatFilter(c.id)}
            >
              <i className="dot" style={{ background: c.color }} />
              {c.name}
            </button>
          ))}
          {hasUncategorized && (
            <button
              role="radio"
              aria-checked={catFilter === 'none'}
              className={`chip ${catFilter === 'none' ? 'on' : ''}`}
              onClick={() => setCatFilter('none')}
            >
              Sin categoría
            </button>
          )}
        </div>

        <div className={`cal heat ${kind === 'week' ? 'week-cal' : ''}`}>
          {(kind === 'month' ? headers : days.map((d) => WEEKDAY_SHORT[isoWeekday(d) - 1])).map((h, i) => (
            <span key={`${h}${i}`} className="cal-h">
              {h}
            </span>
          ))}
          {Array.from({ length: lead }, (_, i) => (
            <span key={`x${i}`} />
          ))}
          {days.map((d) => {
            const a = activity.get(d)!;
            const lvl = heatLevel(a.rate);
            const future = compareDays(d, today) > 0;
            return (
              <button
                key={d}
                disabled={future}
                className={`cal-d ${lvl === null ? 'lvl-n' : `lvl-${lvl}`} ${day === d ? 'sel' : ''} ${d === today ? 'today' : ''}`}
                onClick={() => setSelected(d)}
                aria-label={`${d}: ${a.rate === null ? 'sin objetivos' : `${a.done} de ${a.total}`}`}
              >
                {Number(d.slice(8))}
              </button>
            );
          })}
        </div>
        <div className="heat-legend" aria-hidden="true">
          <span>0%</span>
          {[0, 1, 2, 3, 4].map((l) => (
            <i key={l} className={`lvl-${l}`} />
          ))}
          <span>100%</span>
        </div>

        {day && detail && (
          <div className="day-detail">
            <h3>{dayLabel(day, today)}</h3>
            {detail.items.length === 0 ? (
              <p className="muted small">Ese día no había objetivos que evaluar.</p>
            ) : (
              <>
                {detail.total > 0 && (
                  <p className="muted small">
                    {detail.done} de {detail.total} {detail.total === 1 ? 'objetivo' : 'objetivos'} del día
                  </p>
                )}
                <ul className="plain-list">
                  {detail.items.map((i) => (
                    <li key={i.habit.id} className="detail-row">
                      <span>
                        {i.done ? '✓ ' : '○ '}
                        {i.habit.name}
                      </span>
                      <small className="muted">{itemText(i)}</small>
                    </li>
                  ))}
                </ul>
              </>
            )}
            <button className="btn secondary" onClick={() => nav(`/habitos?dia=${day}`)}>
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
          Una semana cuenta cuando cumples al menos el {GLOBAL_THRESHOLD}% de sus objetivos, de todas las frecuencias. La semana en curso nunca rompe la racha.
        </p>
      </section>
    </>
  );
}
