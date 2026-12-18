import { useEffect, useState } from 'react';
import { HashRouter, NavLink, Navigate, Route, Routes, useNavigate } from 'react-router';
import { IconHabits, IconProfile, IconStats, IconWorld } from './components/Icons';
import { useAppStatus } from './appStatus';
import { HabitsScreen } from './screens/HabitsScreen';
import { HabitFormScreen } from './screens/HabitFormScreen';
import { HabitDetailScreen } from './screens/HabitDetailScreen';
import { AllHabitsScreen } from './screens/AllHabitsScreen';
import { WorldScreen } from './screens/WorldScreen';
import { StatsScreen } from './screens/StatsScreen';
import { ProfileScreen } from './screens/ProfileScreen';

function BackupBanner() {
  const s = useAppStatus();
  const nav = useNavigate();
  if (!s.backupDue) return null;
  return (
    <button className="banner" onClick={() => nav('/perfil#copias')}>
      <span>
        <strong>Haz una copia de seguridad.</strong>{' '}
        {s.lastExportAt ? 'Han pasado varios días desde la última.' : 'Aún no has guardado ninguna.'}
      </span>
      <span className="banner-go">Ir</span>
    </button>
  );
}

function SavedPill() {
  const { lastSavedAt } = useAppStatus();
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!lastSavedAt) return;
    setVisible(true);
    const t = setTimeout(() => setVisible(false), 1400);
    return () => clearTimeout(t);
  }, [lastSavedAt]);
  return (
    <div className={`saved-pill ${visible ? 'show' : ''}`} aria-live="polite">
      Guardado
    </div>
  );
}

const TABS = [
  { to: '/habitos', label: 'Hábitos', Icon: IconHabits },
  { to: '/mundo', label: 'Mi mundo', Icon: IconWorld },
  { to: '/evolucion', label: 'Evolución', Icon: IconStats },
  { to: '/perfil', label: 'Perfil', Icon: IconProfile },
];

function Shell() {
  return (
    <div className="shell">
      <BackupBanner />
      <main className="content">
        <Routes>
          <Route path="/habitos" element={<HabitsScreen />} />
          <Route path="/habitos/nuevo" element={<HabitFormScreen />} />
          <Route path="/habitos/todos" element={<AllHabitsScreen />} />
          <Route path="/habitos/:id" element={<HabitDetailScreen />} />
          <Route path="/habitos/:id/editar" element={<HabitFormScreen />} />
          <Route path="/mundo" element={<WorldScreen />} />
          <Route path="/evolucion" element={<StatsScreen />} />
          <Route path="/perfil" element={<ProfileScreen />} />
          <Route path="*" element={<Navigate to="/habitos" replace />} />
        </Routes>
      </main>
      <SavedPill />
      <nav className="tabbar" aria-label="Secciones">
        {TABS.map(({ to, label, Icon }) => (
          <NavLink key={to} to={to} className={({ isActive }) => `tab ${isActive ? 'active' : ''}`}>
            <Icon />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

export function App() {
  return (
    <HashRouter>
      <Shell />
    </HashRouter>
  );
}
