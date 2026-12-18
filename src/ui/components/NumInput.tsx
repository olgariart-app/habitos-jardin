// Casilla numérica que se puede dejar vacía mientras escribes (sin que aparezca un 0 delante).
import { useEffect, useState } from 'react';

type Props = {
  value: number;
  onChange: (n: number) => void;
  min?: number;
  max?: number;
  decimal?: boolean;
  className?: string;
  'aria-label'?: string;
};

export function NumInput({ value, onChange, min, max, decimal, className, ...rest }: Props) {
  const [text, setText] = useState(String(value));
  useEffect(() => {
    // Si el valor cambia desde fuera (p. ej. al cargar un hábito para editarlo), se muestra.
    setText((t) => {
      const shown = t === '' ? 0 : Number(t.replace(',', '.'));
      return shown === value ? t : String(value);
    });
  }, [value]);
  return (
    <input
      type="text"
      inputMode={decimal ? 'decimal' : 'numeric'}
      className={className}
      value={text}
      aria-label={rest['aria-label']}
      onFocus={(e) => e.target.select()}
      onChange={(e) => {
        const t = e.target.value.replace(decimal ? /[^\d.,]/g : /\D/g, '');
        setText(t);
        const n = Number(t.replace(',', '.'));
        if (t !== '' && Number.isFinite(n)) onChange(n);
        else onChange(0); // vacío: la validación avisará si se intenta guardar así
      }}
      onBlur={() => {
        let n = Number(text.replace(',', '.'));
        if (text === '' || !Number.isFinite(n)) n = min ?? 1;
        if (min !== undefined && n < min) n = min;
        if (max !== undefined && n > max) n = max;
        setText(String(n));
        onChange(n);
      }}
    />
  );
}
