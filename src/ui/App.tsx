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
import {
  ProfileAccountScreen,
  ProfileAppearanceScreen,
  ProfileHabitsScreen,
  ProfileNotificationsScreen,
  ProfileScreen,
} from './screens/ProfileScreen';
import { ProfileDataScreen } from './screens/ProfileDataScreen';

function BackupBanner() {
  const s = useAppStatus();
  const nav = useNavigate();
  if (!s.backupDue) return null;
  return (
    <button className="banner" onClick={() => nav('/perfil/datos')}>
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
  const { settings } = useAppStatus();
  useEffect(() => {
    // Preparado para temas: los colores salen de variables CSS según data-theme.
    document.documentElement.dataset.theme = settings.theme ?? 'calido';
  }, [settings.theme]);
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
          <Route path="/perfil/cuenta" element={<ProfileAccountScreen />} />
          <Route path="/perfil/habitos" element={<ProfileHabitsScreen />} />
          <Route path="/perfil/notificaciones" element={<ProfileNotificationsScreen />} />
          <Route path="/perfil/datos" element={<ProfileDataScreen />} />
          <Route path="/perfil/apariencia" element={<ProfileAppearanceScreen />} />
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
