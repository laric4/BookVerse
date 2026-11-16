import { Book, LibraryEntry } from './book.model';

export interface Profile {
  /** Identificador único deste leitor, usado para os amigos reconhecerem o perfil */
  id: string;
  name: string;
  bio: string;
  /** Metas anuais: { "2026": 24 } */
  goals: Record<string, number>;
  /** Foto de perfil (data URL já redimensionada). Fica só neste navegador. */
  avatar?: string;
  /** Imagem de capa do perfil (data URL já redimensionada). */
  banner?: string;
  /** Livros favoritos escolhidos pelo usuário, na ordem em que aparecem. */
  favorites?: Book[];
  /** Cor escolhida para a página de perfil (#rrggbb). Só muda o perfil, não o resto do site. */
  accent?: string;
}

export const MAX_FAVORITES = 6;

export type FriendEntry = Pick<
  LibraryEntry,
  'book' | 'status' | 'rating' | 'liked' | 'spice' | 'review' | 'dateRead' | 'updatedAt'
>;

/** O que vem dentro de um link de perfil compartilhado. */
export interface SharedProfile {
  id: string;
  name: string;
  bio: string;
  /** Link da foto de perfil (só em perfis vindos da nuvem). */
  avatar?: string;
  entries: FriendEntry[];
  sharedAt: string;
}

export interface Friend extends SharedProfile {
  followedAt: string;
}

export interface FeedItem {
  friendId: string;
  friendName: string;
  entry: FriendEntry;
}

export function initials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('') || '?'
  );
}
