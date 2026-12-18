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
});
