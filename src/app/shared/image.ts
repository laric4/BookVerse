/**
 * Lê uma imagem escolhida pelo usuário, recorta no centro para a proporção pedida
 * e reduz o tamanho, para caber no localStorage (que tem poucos MB).
 */
export function resizeImage(file: File, width: number, height: number, quality = 0.82): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('not an image'));
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const targetRatio = width / height;
      let sw = img.naturalWidth;
      let sh = img.naturalHeight;
      if (sw / sh > targetRatio) sw = sh * targetRatio;
      else sh = sw / targetRatio;
      const sx = (img.naturalWidth - sw) / 2;
      const sy = (img.naturalHeight - sh) / 2;

      // Não aumenta imagens pequenas
      const scale = Math.min(1, width / sw);
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(sw * scale));
      canvas.height = Math.max(1, Math.round(sh * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('no canvas'));
        return;
      }
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('invalid image'));
    };
    img.src = url;
  });
}

/** Maior GIF aceito para o banner (o GIF não é redimensionado, senão perde a animação). */
export const MAX_GIF_BYTES = 5 * 1024 * 1024;

/** Lê um GIF como data URL sem mexer nele, para manter a animação. */
export function readGif(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (file.type !== 'image/gif') return reject(new Error('not a gif'));
    if (file.size > MAX_GIF_BYTES) return reject(new Error('too big'));
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error ?? new Error('read failed'));
    reader.readAsDataURL(file);
  });
}

/**
 * Reduz a foto para caber em `maxSide` pixels no maior lado, sem cortar (fotos do feed).
 * Sempre sai em JPEG — isso também remove dados escondidos da foto, como a localização (EXIF).
 */
export function fitImage(file: File, maxSide = 1600, quality = 0.85): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('not an image'));
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('no canvas'));
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('invalid image'));
    };
    img.src = url;
  });
}
