import { ComingSoon, ScreenHeader } from './Placeholders';

export function HabitsScreen() {
  const today = new Date().toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
  return (
    <>
      <ScreenHeader title="Hábitos" subtitle={today.charAt(0).toUpperCase() + today.slice(1)} />
      <ComingSoon phase="Fase 3">
        Aquí verás los hábitos de hoy, tu progreso diario y semanal, y podrás crear hábitos nuevos.
      </ComingSoon>
    </>
  );
}
