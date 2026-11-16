import { LibraryEntry, ReadingStatus } from '../models/book.model';
import { FriendEntry, Profile, SharedProfile } from '../models/social.model';

/**
 * Sem servidor, o perfil viaja dentro do próprio link:
 * JSON compacto -> gzip -> base64url, colocado depois do "#" (que nunca é enviado a servidor nenhum).
 */

const STATUS: (ReadingStatus | null)[] = [null, 'quero-ler', 'lendo', 'lido'];

// [id, título, autores "a|b", coverId, ano, páginas, status, nota*2, curtiu, resenha, dataLeitura, atualizadoEm, pimenta]
type PackedEntry = [string, string, string, number, number, number, number, number, 0 | 1, string, string, string, number?];

interface Packed {
  v: 1;
  i: string;
  n: string;
  b: string;
  t: string;
  e: PackedEntry[];
}

export async function encodeProfile(profile: Profile, entries: LibraryEntry[]): Promise<string> {
  const packed: Packed = {
    v: 1,
    i: profile.id,
    n: profile.name.trim(),
    b: profile.bio.trim(),
    t: new Date().toISOString(),
    e: entries.map((e) => [
      e.book.id,
      e.book.title,
      e.book.authors.join('|'),
      e.book.coverId ?? 0,
      e.book.year ?? 0,
      e.book.pages ?? 0,
      STATUS.indexOf(e.status),
      Math.round(e.rating * 2),
      e.liked ? 1 : 0,
      e.review,
      e.dateRead ?? '',
      e.updatedAt,
      e.spice ?? 0,
    ]),
  };
  return toBase64Url(await gzip(JSON.stringify(packed)));
}

export async function decodeProfile(code: string): Promise<SharedProfile> {
  let data: Packed;
  try {
    data = JSON.parse(await gunzip(fromBase64Url(code.trim()))) as Packed;
  } catch {
    throw new Error('Link de perfil inválido ou incompleto.');
  }
  if (data?.v !== 1 || typeof data.i !== 'string' || !Array.isArray(data.e)) {
    throw new Error('Link de perfil inválido ou incompleto.');
  }

  const entries: FriendEntry[] = data.e
    .filter((p) => Array.isArray(p) && typeof p[0] === 'string' && typeof p[1] === 'string')
    .map((p) => ({
      book: {
        id: p[0],
        title: p[1],
        authors: p[2] ? String(p[2]).split('|') : [],
        coverId: Number(p[3]) || undefined,
        year: Number(p[4]) || undefined,
        pages: Number(p[5]) || undefined,
      },
      status: STATUS[Number(p[6])] ?? null,
      rating: Math.min(5, Math.max(0, Number(p[7]) / 2 || 0)),
      liked: p[8] === 1,
      spice: Math.min(5, Math.max(0, Math.round(Number(p[12]) || 0))),
      review: String(p[9] ?? ''),
      dateRead: p[10] ? String(p[10]) : null,
      updatedAt: String(p[11] ?? data.t),
    }));

  return {
    id: data.i,
    name: String(data.n || 'Leitor anônimo'),
    bio: String(data.b ?? ''),
    sharedAt: String(data.t),
    entries,
  };
}

async function gzip(text: string): Promise<Uint8Array<ArrayBuffer>> {
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function gunzip(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).text();
}

function toBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(code: string): Uint8Array<ArrayBuffer> {
  const b64 = code.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}
