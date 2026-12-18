// Guardar y abrir archivos en el iPhone sin servicios externos.
// Exportar: menú de compartir de iOS (Guardar en Archivos, Google Drive…).
// Importar: selector de archivos de iOS (incluye Google Drive si está activado en Archivos).

export type ShareResult = 'compartido' | 'descargado' | 'cancelado';

export async function shareOrDownload(fileName: string, text: string): Promise<ShareResult> {
  const file = new File([text], fileName, { type: 'application/json' });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.share && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], title: fileName });
      return 'compartido';
    } catch (e) {
      if ((e as DOMException).name === 'AbortError') return 'cancelado';
      // Si compartir falla por otro motivo, se descarga el archivo.
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return 'descargado';
}

/** Abre el selector de archivos y devuelve el texto del archivo elegido (o null). */
export function pickTextFile(): Promise<{ name: string; text: string } | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    // Sin filtro estricto: iOS a veces desactiva archivos .json de Google Drive si se filtra.
    input.accept = 'application/json,.json,text/plain';
    input.style.display = 'none';
    input.onchange = async () => {
      const f = input.files?.[0];
      input.remove();
      if (!f) return resolve(null);
      resolve({ name: f.name, text: await f.text() });
    };
    input.oncancel = () => {
      input.remove();
      resolve(null);
    };
    document.body.appendChild(input);
    input.click();
  });
}

export async function requestPersistentStorage(): Promise<boolean | null> {
  if (!navigator.storage?.persist) return null;
  if (await navigator.storage.persisted()) return true;
  return navigator.storage.persist();
}

export function isStandalone(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}
