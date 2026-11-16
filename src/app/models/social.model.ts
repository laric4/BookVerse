import { LibraryEntry } from './book.model';

export interface Profile {
  /** Identificador único deste leitor, usado para os amigos reconhecerem o perfil */
  id: string;
  name: string;
  bio: string;
  /** Metas anuais: { "2026": 24 } */
  goals: Record<string, number>;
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
