/** Um post do feed (foto + legenda). */
export interface Post {
  id: string;
  userId: string;
  caption: string;
  /** Link público; só existe depois que a foto foi aprovada pela moderação */
  imageUrl: string | null;
  status: 'pending' | 'approved';
  createdAt: string;
  author: { name: string; username?: string; avatar?: string };
}

/** O que a moderação respondeu ao publicar. */
export type PublishResult = 'approved' | 'rejected' | 'pending';

export const MAX_CAPTION = 500;
export const FEED_PAGE = 20;
