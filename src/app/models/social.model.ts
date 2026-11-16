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
  /** Nome de usuário único (sem o @), usado para os amigos te acharem */
  username?: string;
  /** true = nome em letra normal; o padrão é letra cursiva */
  plainName?: boolean;
  /** Cor escolhida para a página de perfil (#rrggbb). Só muda o perfil, não o resto do site. */
  accent?: string;
}

export const MAX_FAVORITES = 6;

/** Regras do @: 3 a 20 caracteres, só letras minúsculas sem acento, números, _ e . */
export const USERNAME_PATTERN = /^[a-z0-9_.]{3,20}$/;

/** Tira o @ da frente, espaços e deixa minúsculo. */
export function normalizeUsername(value: string): string {
  return value.trim().replace(/^@+/, '').toLowerCase();
}

/** Resultado da busca de pessoas. */
export interface PersonResult {
  id: string;
  name: string;
  username?: string;
  avatar?: string;
  bio: string;
}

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
  /** @ da pessoa (só em perfis vindos da nuvem). */
  username?: string;
  /** Banner, cor e estilo do nome (só em perfis vindos da nuvem). */
  banner?: string;
  accent?: string;
  plainName?: boolean;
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
