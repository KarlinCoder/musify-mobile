import {
  Directory,
  File,
  FileMode,
  Paths,
  type FileHandle,
} from "expo-file-system";
import { Album, Asset, requestPermissionsAsync } from "expo-media-library";

const ALBUM_NAME = "musify";

/**
 * Asegura que existe el directorio Music/musify en Documents
 */
export async function ensureMusicDirectory(): Promise<Directory> {
  const dir = new Directory(Paths.document, "music");
  await dir.create({ intermediates: true, idempotent: true });
  return dir;
}

/**
 * Genera nombre de archivo seguro (sin caracteres problemáticos para MediaStore)
 */
export function generateSafeFileName(
  artist: string,
  title: string,
  trackId: number,
  extension: string
): string {
  const baseName = `${artist} - ${title}`
    .replace(/[!\"#$%&'*+,\\/:;<=>?@\\[\\\\\\]\\^`{|}~]+/g, " ")
    .replace(/\\s+/g, " ")
    .trim();

  return (baseName || `track-${trackId}`) + extension;
}

/**
 * Crea archivo de salida en Music/musify
 */
export async function createOutputFile(
  dir: Directory,
  fileName: string
): Promise<File> {
  const file = new File(dir, fileName);
  await file.create({ overwrite: true });
  return file;
}

/**
 * Crea archivo temporal en caché para descarga cifrada
 */
export async function createTempEncFile(trackId: number): Promise<File> {
  const temp = new File(
    Paths.cache,
    `deezer-${trackId}-${Date.now()}.enc`
  );
  await temp.create({ overwrite: true });
  return temp;
}

/**
 * Publica el archivo en la biblioteca multimedia de Android (Music/musify)
 * Devuelve la URI final file://
 */
export async function publishToMusicLibrary(uri: string): Promise<string> {
  const { granted } = await requestPermissionsAsync(true);
  if (!granted) {
    throw new Error("Permiso de almacenamiento denegado");
  }

  const existingAlbum = await Album.get(ALBUM_NAME);
  if (existingAlbum) {
    const asset = await Asset.create(uri, existingAlbum);
    return asset.getUri();
  }

  const asset = await Asset.create(uri);
  await Album.create(ALBUM_NAME, [asset], true);
  return asset.getUri();
}

/**
 * Elimina archivo si existe
 */
export async function deleteIfExists(file: File): Promise<void> {
  try {
    // file.exists is a property in expo-file-system
    if (file.exists) {
      await file.delete();
    }
  } catch {}
}

/**
 * Abre handle de lectura
 */
export function openReadHandle(file: File): FileHandle {
  return file.open(FileMode.ReadOnly);
}

/**
 * Abre handle de escritura
 */
export function openWriteHandle(file: File): FileHandle {
  return file.open(FileMode.WriteOnly);
}

/**
 * Cierra handles
 */
export function closeHandles(...handles: FileHandle[]): void {
  for (const handle of handles) {
    try {
      handle.close();
    } catch {}
  }
}