import type { IconConfig } from '../types';

export const ICON_SIZE_MIN = 72;
export const ICON_SIZE_MAX = 260;
export const ICON_SIZE_DEFAULT = 190;
export const ICON_ROTATION_MIN = -180;
export const ICON_ROTATION_MAX = 180;
export const ICON_ROTATION_DEFAULT = 0;
/** Предел длины data URL: значок не должен раздувать payload Supabase. */
export const ICON_DATA_MAX = 200_000;

const MAX_FILE_BYTES = 8 * 1024 * 1024;
const MAX_SIDE = 256;

export function clampIconSize(value: unknown, fallback = ICON_SIZE_DEFAULT): number {
  const numeric = typeof value === 'number' && Number.isFinite(value) ? value : fallback;
  return Math.min(ICON_SIZE_MAX, Math.max(ICON_SIZE_MIN, Math.round(numeric)));
}

/** Поворот значка в градусах: целое число в диапазоне -180…180. */
export function clampIconRotation(value: unknown, fallback = ICON_ROTATION_DEFAULT): number {
  const numeric = typeof value === 'number' && Number.isFinite(value) ? value : fallback;
  return Math.min(ICON_ROTATION_MAX, Math.max(ICON_ROTATION_MIN, Math.round(numeric)));
}

function isImageDataUrl(value: string): boolean {
  return value.startsWith('data:image/') && value.length <= ICON_DATA_MAX;
}

/** Приводит сохранённый значок к актуальной модели, отбрасывая битые данные. */
export function normalizeIcon(raw: unknown): IconConfig | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const source = raw as Partial<IconConfig>;
  if (source.kind !== 'preset' && source.kind !== 'custom') return undefined;
  if (typeof source.value !== 'string' || source.value.length === 0) return undefined;
  if (source.kind === 'custom' && !isImageDataUrl(source.value)) return undefined;
  return {
    kind: source.kind,
    value: source.value,
    size: clampIconSize(source.size),
    rotation: clampIconRotation(source.rotation),
  };
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Не удалось прочитать файл'));
    };
    reader.onerror = () => reject(new Error('Не удалось прочитать файл'));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Не удалось открыть изображение'));
    image.src = src;
  });
}

/**
 * Читает выбранный файл, уменьшает его до 256 px по длинной стороне
 * и сжимает в WebP, чтобы значок уложился в лимит хранилища.
 */
export async function fileToIconDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Выберите файл изображения');
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new Error('Файл больше 8 МБ — возьмите изображение поменьше');
  }

  const source = await readAsDataUrl(file);
  if (source.length <= ICON_DATA_MAX && file.type === 'image/svg+xml') {
    return source;
  }

  const image = await loadImage(source);
  const longSide = Math.max(image.width, image.height) || 1;
  const scale = Math.min(1, MAX_SIDE / longSide);
  const width = Math.max(1, Math.round(image.width * scale));
  const height = Math.max(1, Math.round(image.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Браузер не поддерживает обработку изображений');

  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, 0, 0, width, height);

  for (const quality of [0.86, 0.72, 0.58, 0.45]) {
    const dataUrl = canvas.toDataURL('image/webp', quality);
    if (dataUrl.length <= ICON_DATA_MAX) return dataUrl;
  }

  throw new Error('Не удалось сжать изображение до 200 КБ — выберите файл проще');
}
