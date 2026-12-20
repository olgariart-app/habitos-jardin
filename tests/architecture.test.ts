// La lógica de negocio (src/core) no puede depender de la base de datos, de la
// interfaz ni del navegador: así se podrá reutilizar en una futura app nativa.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : [p];
  });
}

describe('arquitectura', () => {
  it('src/core no importa de data, ui, platform, react ni dexie', () => {
    const offenders: string[] = [];
    for (const f of files('src/core')) {
      const src = readFileSync(f, 'utf8');
      for (const m of src.matchAll(/from\s+['"]([^'"]+)['"]/g)) {
        const spec = m[1];
        if (/(^|\/)(data|ui|platform|world)(\/|$)/.test(spec) || /^(react|react-dom|dexie|three)/.test(spec)) {
          offenders.push(`${f} → ${spec}`);
        }
      }
      if (/\b(window|document|localStorage|indexedDB)\./.test(src)) offenders.push(`${f} usa APIs del navegador`);
    }
    expect(offenders).toEqual([]);
  });

  it('solo src/data usa la base de datos', () => {
    const offenders = files('src')
      .filter((f) => !f.startsWith(join('src', 'data')))
      .filter((f) => /from\s+['"]dexie['"]/.test(readFileSync(f, 'utf8')));
    expect(offenders).toEqual([]);
  });

  // --- Separación entre el sistema de hábitos y el videojuego ----------------------
  const importsOf = (f: string) => [...readFileSync(f, 'utf8').matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)].map((m) => m[1]);
  const staticImportsOf = (f: string) => [...readFileSync(f, 'utf8').matchAll(/from\s+['"]([^'"]+)['"]/g)].map((m) => m[1]);
  const check = (dir: string, bad: RegExp, list = importsOf) =>
    files(dir).flatMap((f) =>
      list(f)
        .filter((s) => bad.test(s))
        .map((s) => `${f} → ${s}`),
    );

  it('la lógica de hábitos y la del juego no se importan entre sí', () => {
    expect(check('src/core/habits', /(^|\/)game(\/|$)/)).toEqual([]);
    expect(check('src/core/game', /(^|\/)habits(\/|$)/)).toEqual([]);
  });

  it('la lógica del juego no depende de los modelos 3D ni de React', () => {
    expect(check('src/core/game', /^(three|@react-three|react)/)).toEqual([]);
  });

  it('el juego no usa los datos ni la lógica de los hábitos (todavía sin integración)', () => {
    expect(check('src/game', /(habitsRepo|core\/habits|ui\/)/)).toEqual([]);
    expect(check('src/data/game', /(habitsRepo|core\/habits)/)).toEqual([]);
    expect(check('src/data', /data\/game|\/game\//).filter((x) => !x.startsWith(join('src', 'data', 'game')))).toEqual([]);
  });

  it('la lógica de cultivos no depende del terreno, la navegación, la cámara ni el jardín', () => {
    const bad = /(navigation|movement|camera|catalog\/garden|interactions|world)$/;
    expect(importsOf('src/core/game/crops.ts').filter((s) => bad.test(s))).toEqual([]);
    expect(importsOf('src/core/game/catalog/crops.ts')).toEqual([]);
    expect(importsOf('src/data/game/gameRepo.ts').filter((s) => bad.test(s) && !s.endsWith('core/game/world'))).toEqual([]);
  });

  it('Three.js y React Three Fiber solo se usan dentro de src/game', () => {
    const offenders = files('src')
      .filter((f) => !f.startsWith(join('src', 'game')))
      .flatMap((f) =>
        importsOf(f)
          .filter((s) => /^(three|@react-three)/.test(s))
          .map((s) => `${f} → ${s}`),
      );
    expect(offenders).toEqual([]);
  });

  it('la app solo carga el juego de forma diferida (a través de src/game/index.ts)', () => {
    // Fuera de src/game solo se puede importar src/game/index.ts, que no importa nada de forma
    // fija: solo contiene el import dinámico del juego.
    const offenders = files('src')
      .filter((f) => !f.startsWith(join('src', 'game')))
      .flatMap((f) =>
        staticImportsOf(f)
          .filter((s) => /(^|\/)game(\/|$)/.test(s) && !/core\/game|data\/game/.test(s) && !s.startsWith('./') && !/\/game(\/index)?$/.test(s))
          .map((s) => `${f} → ${s}`),
      );
    expect(offenders).toEqual([]);
    expect(staticImportsOf(join('src', 'game', 'index.ts'))).toEqual([]);
    expect(readFileSync(join('src', 'game', 'index.ts'), 'utf8')).toMatch(/import\(['"]\.\/GameView['"]\)/);
  });
});
