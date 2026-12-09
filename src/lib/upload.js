import { sb } from './supabase';

/** Convierte imágenes a WebP (máx. 1400 px) para que la tienda cargue rápido. */
async function toWebp(file, max = 1400) {
  if (!file.type.startsWith('image/') || file.type === 'image/svg+xml' || file.type === 'image/gif') return file;
  try {
    const bmp = await createImageBitmap(file);
    const s = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * s);
    c.height = Math.round(bmp.height * s);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise((r) => c.toBlob(r, 'image/webp', 0.82));
    return blob ? new File([blob], file.name.replace(/\.\w+$/, '') + '.webp', { type: 'image/webp' }) : file;
  } catch {
    return file;
  }
}

/** Sube archivos. Bucket "products" devuelve URLs públicas; "proofs" devuelve rutas privadas. */
export async function uploadFiles(bucket, folder, files) {
  const list = [...files].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  const out = [];
  for (let i = 0; i < list.length; i++) {
    const f = await toWebp(list[i]);
    const path = `${folder}/${Date.now()}-${i}-${f.name.replace(/[^\w.-]+/g, '_')}`;
    const { error } = await sb().storage.from(bucket).upload(path, f, { contentType: f.type, cacheControl: '31536000' });
    if (error) throw error;
    out.push(bucket === 'products' ? sb().storage.from(bucket).getPublicUrl(path).data.publicUrl : path);
  }
  return out;
}
