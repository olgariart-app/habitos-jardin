// Decoración colocada en una zona: cada objeto en su sitio y con su giro (cuartos de vuelta).
// Solo carga naturaleza.glb o casa.glb si algún objeto los usa; se liberan al salir.
import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import { getDecor } from '../../core/game/catalog/decor';
import type { PlacedDecor } from '../../core/game/types';
import { useModel } from '../engine/assets';
import { DecorModel, needsLib } from './DecorModel';

import { HOUSE_MODEL_URL as HOUSE_URL, NATURE_MODEL_URL as NATURE_URL } from '../scenes/garden/urls';

export function DecorLayer({ decor }: { decor: PlacedDecor[] }) {
  const models = decor.map((d) => getDecor(d.itemId)?.model ?? '');
  const naturaleza = useModel(models.some((m) => needsLib(m, 'naturaleza')) ? NATURE_URL : null);
  const casa = useModel(models.some((m) => needsLib(m, 'casa')) ? HOUSE_URL : null);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => invalidate(), [decor, naturaleza, casa, invalidate]);
  const libs = { naturaleza, casa };
  return (
    <group name="decoracion">
      {decor.map((d) => {
        const def = getDecor(d.itemId);
        if (!def) return null;
        return (
          <group key={d.id} position={[d.x, 0, d.z]} rotation-y={(-d.rot * Math.PI) / 2} name={`deco-${d.itemId}`}>
            <DecorModel model={def.model} libs={libs} />
          </group>
        );
      })}
    </group>
  );
}
