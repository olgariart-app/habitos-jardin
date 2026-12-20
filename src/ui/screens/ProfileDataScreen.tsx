import { useEffect, useState } from 'react';
import { backupFileName, validateBackup, type Backup, type BackupSummary } from '../../core/backup/format';
import { daysSince, REMINDER_OPTIONS } from '../../core/backup/reminder';
import { getDB } from '../../data/db';
import {
  createBackup,
  currentFingerprint,
  deleteAllData,
  importBackup,
  listSnapshots,
  markExported,
  restoreSnapshot,
  takeSnapshot,
} from '../../data/backupService';
import type { Snapshot } from '../../data/db';
import { setSetting } from '../../data/settingsRepo';
import { loadTestData } from '../../data/testData';
import { isStandalone, pickTextFile, shareOrDownload } from '../../platform/files';
import { APP_VERSION, refreshStatus, useAppStatus } from '../appStatus';
import { Dialog } from '../components/Dialog';
import { SubHeader } from '../components/SubHeader';

const TABLE_LABELS: Record<string, string> = {
  categories: 'Categorías',
  habits: 'Hábitos',
  logs: 'Registros',
  plots: 'Parcelas',
  inventory: 'Inventario',
  settings: 'Ajustes',
  world: 'Mundo',
  progress: 'Progreso del juego',
  ledger: 'Registro de monedas',
  layout: 'Distribución del jardín',
  collection: 'Decoración y ropa',
};

const REASON_LABELS: Record<Snapshot['reason'], string> = {
  diaria: 'Copia interna diaria',
  'antes-de-importar': 'Antes de importar',
  'antes-de-restaurar': 'Antes de restaurar',
  'antes-de-borrar': 'Antes de borrar',
  'antes-de-actualizar': 'Antes de actualizar',
};

const fmtDateTime = (iso: string) =>
  new Date(iso).toLocaleString('es-ES', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

function Counts({ counts }: { counts: Record<string, number> }) {
  return (
    <dl className="counts">
      {Object.entries(counts).map(([k, v]) => (
        <div key={k}>
          <dt>{TABLE_LABELS[k] ?? k}</dt>
          <dd>{v.toLocaleString('es-ES')}</dd>
        </div>
      ))}
    </dl>
  );
}

type Modal =
  | { kind: 'none' }
  | { kind: 'message'; title: string; body: string; undoId?: number }
  | { kind: 'import-preview'; backup: Backup; summary: BackupSummary; fileName: string }
  | { kind: 'confirm-delete' }
  | { kind: 'confirm-test-data' }
  | { kind: 'confirm-restore'; snap: Snapshot };

export function ProfileDataScreen() {
  const s = useAppStatus();
  const db = getDB();
  const [modal, setModal] = useState<Modal>({ kind: 'none' });
  const [snapshots, setSnapshots] = useState<Snapshot[]>([]);
  const [busy, setBusy] = useState(false);

  const reloadSnapshots = () => listSnapshots(db).then(setSnapshots);
  useEffect(() => {
    void reloadSnapshots();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.fingerprint]);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      setModal({ kind: 'message', title: 'Algo ha fallado', body: (e as Error).message });
    } finally {
      setBusy(false);
      await refreshStatus();
      await reloadSnapshots();
    }
  };

  const onExport = () =>
    run(async () => {
      const now = new Date();
      const backup = await createBackup(db, APP_VERSION, now);
      const name = backupFileName(now);
      const result = await shareOrDownload(name, JSON.stringify(backup, null, 1));
      if (result === 'cancelado') return;
      await markExported(db, now);
      setModal({
        kind: 'message',
        title: 'Copia creada',
        body: `Archivo: ${name}. ${result === 'compartido' ? 'Comprueba que se ha guardado en el destino que elegiste.' : 'Se ha descargado el archivo.'}`,
      });
    });

  const onPickImport = () =>
    run(async () => {
      const file = await pickTextFile();
      if (!file) return;
      const res = await validateBackup(file.text);
      if (!res.ok) {
        setModal({ kind: 'message', title: 'No se puede importar', body: res.error });
        return;
      }
      setModal({ kind: 'import-preview', backup: res.backup, summary: res.summary, fileName: file.name });
    });

  const confirmImport = (backup: Backup, summary: BackupSummary) =>
    run(async () => {
      const undo = await importBackup(db, backup, APP_VERSION);
      await refreshStatus();
      // Solo se comparan las tablas importadas: una copia antigua no trae datos del juego.
      const fp = await currentFingerprint(db, summary.scope);
      setModal({
        kind: 'message',
        title: fp === summary.fingerprint ? 'Datos recuperados' : 'Atención',
        body:
          fp === summary.fingerprint
            ? `Todo se ha recuperado. La huella de tus datos (${fp}) coincide con la del archivo.`
            : `La huella de los datos (${fp}) no coincide con la del archivo (${summary.fingerprint}). Puedes deshacer la importación.`,
        undoId: undo.id,
      });
    });

  const daysAgo = daysSince(s.lastExportAt, new Date());

  return (
    <>
      <SubHeader title="Datos y copias de seguridad" />

      <section className="card" id="copias">
        <h2>Copias de seguridad</h2>
        <p className="muted">
          Los cambios se guardan solos en este iPhone. La copia es un archivo que guardas fuera (por ejemplo en Google Drive) para recuperar tus datos si se
          pierden.
        </p>
        <div className="kv">
          <span>Última copia</span>
          <strong className={s.backupDue ? 'warn' : ''}>
            {s.lastExportAt ? `${fmtDateTime(s.lastExportAt)} · ${daysAgo === 0 ? 'hoy' : `hace ${daysAgo} ${daysAgo === 1 ? 'día' : 'días'}`}` : 'Ninguna'}
          </strong>
        </div>
        <div className="kv">
          <span>Huella de tus datos</span>
          <strong className="mono">{s.fingerprint ?? 'sin datos'}</strong>
        </div>
        {s.counts && <Counts counts={s.counts} />}
        <div className="row-actions">
          <button className="btn primary" disabled={busy} onClick={onExport}>
            Exportar copia
          </button>
          <button className="btn secondary" disabled={busy} onClick={onPickImport}>
            Importar copia
          </button>
        </div>
        <label className="field inline">
          <span>Recordarme hacer una copia cada</span>
          <select value={s.settings.backupReminderDays} onChange={(e) => void setSetting(db, 'backupReminderDays', Number(e.target.value))}>
            {REMINDER_OPTIONS.map((d) => (
              <option key={d} value={d}>
                {d} días
              </option>
            ))}
          </select>
        </label>
      </section>

      <section className="card">
        <h2>Guardar la copia en Google Drive</h2>
        <ol className="steps">
          <li>
            Pulsa <strong>Exportar copia</strong>. Se abre el menú de compartir del iPhone.
          </li>
          <li>
            Elige <strong>Drive</strong> (si no aparece, desliza la fila de apps y pulsa «Más»). También sirve «Guardar en Archivos» y elegir la carpeta de
            Google Drive.
          </li>
          <li>Elige una carpeta, por ejemplo «Copias hábitos», y pulsa Subir o Guardar.</li>
        </ol>
        <h3 className="sub">Para recuperarla</h3>
        <ol className="steps">
          <li>
            Pulsa <strong>Importar copia</strong>. Se abre la app Archivos.
          </li>
          <li>
            En «Explorar», entra en <strong>Drive</strong> y busca el archivo <span className="mono">habitos-jardin-copia-…json</span> más reciente.
          </li>
          <li>Revisa el resumen que muestra la app y confirma. La huella debe coincidir con la del archivo.</li>
        </ol>
        <p className="muted small">Si Drive no aparece en Archivos, abre la app de Google Drive una vez y actívalo en Archivos → Explorar → ⋯ → Editar.</p>
      </section>

      <section className="card">
        <h2>Puntos de restauración</h2>
        <p className="muted">
          Copias internas automáticas: una al día (se guardan 7) y otra antes de importar, restaurar o borrar. Sirven para deshacer errores, pero están en este
          mismo iPhone: no sustituyen a la copia exportada.
        </p>
        {snapshots.length === 0 && <p className="muted small">Todavía no hay ninguno.</p>}
        <ul className="snapshots">
          {snapshots.map((snap) => (
            <li key={snap.id}>
              <div>
                <strong>{REASON_LABELS[snap.reason]}</strong>
                <span className="muted small">
                  {fmtDateTime(snap.createdAt)} · huella <span className="mono">{snap.fingerprint}</span>
                </span>
              </div>
              <button className="btn link" disabled={busy} onClick={() => setModal({ kind: 'confirm-restore', snap })}>
                Restaurar
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className="card">
        <h2>Ensayo con datos de prueba</h2>
        <p className="muted">
          Para probar la copia antes de usar datos reales: carga datos de prueba, expórtalos, bórralo todo e importa el archivo. La huella debe volver a ser la
          misma.
        </p>
        <div className="row-actions">
          <button className="btn secondary" disabled={busy} onClick={() => setModal({ kind: 'confirm-test-data' })}>
            Cargar datos de prueba
          </button>
          <button className="btn danger" disabled={busy || !s.hasData} onClick={() => setModal({ kind: 'confirm-delete' })}>
            Borrar todos los datos
          </button>
        </div>
      </section>

      <section className="card">
        <h2>Esta app en tu iPhone</h2>
        <div className="kv">
          <span>Abierta desde el icono</span>
          <strong className={isStandalone() ? 'ok' : 'warn'}>{isStandalone() ? 'Sí' : 'No, en el navegador'}</strong>
        </div>
        <div className="kv">
          <span>Almacenamiento persistente</span>
          <strong>{s.persisted === null ? 'No disponible' : s.persisted ? 'Concedido' : 'No concedido por iOS'}</strong>
        </div>
      </section>

      {modal.kind === 'message' && (
        <Dialog
          title={modal.title}
          actions={[
            ...(modal.undoId !== undefined
              ? [
                  {
                    label: 'Deshacer importación',
                    kind: 'secondary' as const,
                    onClick: () => {
                      const id = modal.undoId!;
                      setModal({ kind: 'none' });
                      void run(() => restoreSnapshot(db, id, APP_VERSION));
                    },
                  },
                ]
              : []),
            { label: 'Aceptar', kind: 'primary', onClick: () => setModal({ kind: 'none' }) },
          ]}
        >
          <p>{modal.body}</p>
        </Dialog>
      )}

      {modal.kind === 'import-preview' && (
        <Dialog
          title="¿Recuperar esta copia?"
          actions={[
            { label: 'Cancelar', onClick: () => setModal({ kind: 'none' }) },
            {
              label: 'Reemplazar mis datos',
              kind: 'danger',
              onClick: () => {
                const { backup, summary } = modal;
                setModal({ kind: 'none' });
                void confirmImport(backup, summary);
              },
            },
          ]}
        >
          <p className="small muted">{modal.fileName}</p>
          <p>
            Copia del <strong>{modal.summary.exportedAt ? fmtDateTime(modal.summary.exportedAt) : '¿?'}</strong>. El archivo está completo y sin daños.
          </p>
          <Counts counts={modal.summary.counts} />
          {modal.summary.firstLogDate && (
            <p className="small">
              Registros del {modal.summary.firstLogDate} al {modal.summary.lastLogDate}.
            </p>
          )}
          <p className="small">
            Huella del archivo: <span className="mono">{modal.summary.fingerprint}</span>
          </p>
          <p className="small warn">Tus datos actuales se sustituirán por los de la copia. Antes se guardará un punto de restauración para poder deshacerlo.</p>
        </Dialog>
      )}

      {modal.kind === 'confirm-delete' && (
        <Dialog
          title="¿Borrar todos los datos?"
          actions={[
            { label: 'Cancelar', onClick: () => setModal({ kind: 'none' }) },
            {
              label: 'Borrar todo',
              kind: 'danger',
              onClick: () => {
                setModal({ kind: 'none' });
                void run(async () => {
                  const undo = await deleteAllData(db, APP_VERSION);
                  setModal({
                    kind: 'message',
                    title: 'Datos borrados',
                    body: 'Se han borrado todos los datos de este iPhone. Puedes recuperarlos importando tu copia o desde el punto de restauración «Antes de borrar».',
                    undoId: undo.id,
                  });
                });
              },
            },
          ]}
        >
          <p>Se borrarán hábitos, registros, jardín, inventario y ajustes de este iPhone.</p>
          <p className="small muted">Antes se guarda un punto de restauración.</p>
        </Dialog>
      )}

      {modal.kind === 'confirm-test-data' && (
        <Dialog
          title="¿Cargar datos de prueba?"
          actions={[
            { label: 'Cancelar', onClick: () => setModal({ kind: 'none' }) },
            {
              label: 'Cargar',
              kind: 'primary',
              onClick: () => {
                setModal({ kind: 'none' });
                void run(async () => {
                  await takeSnapshot(db, 'antes-de-borrar', APP_VERSION);
                  await loadTestData(db);
                });
              },
            },
          ]}
        >
          <p>
            Se sustituirán los datos actuales por 6 hábitos de prueba con unos 4 meses de registros, 3 parcelas e inventario. Antes se guarda un punto de
            restauración.
          </p>
        </Dialog>
      )}

      {modal.kind === 'confirm-restore' && (
        <Dialog
          title="¿Restaurar este punto?"
          actions={[
            { label: 'Cancelar', onClick: () => setModal({ kind: 'none' }) },
            {
              label: 'Restaurar',
              kind: 'danger',
              onClick: () => {
                const id = modal.snap.id!;
                setModal({ kind: 'none' });
                void run(() => restoreSnapshot(db, id, APP_VERSION));
              },
            },
          ]}
        >
          <p>
            Tus datos volverán a como estaban el {fmtDateTime(modal.snap.createdAt)} (huella <span className="mono">{modal.snap.fingerprint}</span>). Antes se
            guardará un punto con los datos actuales.
          </p>
        </Dialog>
      )}
    </>
  );
}
