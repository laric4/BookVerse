import { Injectable } from '@angular/core';
import { FEED_PAGE, Post, PublishResult } from '../models/post.model';
import { SupabaseService } from './supabase.service';

interface PostRow {
  id: string;
  user_id: string;
  caption: string;
  image_url: string | null;
  status: 'pending' | 'approved';
  created_at: string;
  author: { name: string; username: string | null; avatar_url: string | null } | null;
}

const SELECT = 'id, user_id, caption, image_url, status, created_at, author:profiles(name, username, avatar_url)';

function fromRow(r: PostRow): Post {
  return {
    id: r.id,
    userId: r.user_id,
    caption: r.caption ?? '',
    imageUrl: r.image_url,
    status: r.status,
    createdAt: r.created_at,
    author: {
      name: r.author?.name || (r.author?.username ? '@' + r.author.username : 'Leitor anônimo'),
      username: r.author?.username ?? undefined,
      avatar: r.author?.avatar_url ?? undefined,
    },
  };
}

/**
 * Feed de fotos (só com conta).
 * Publicar = enviar a foto para o bucket privado → criar o post "pending" → pedir a moderação.
 */
@Injectable({ providedIn: 'root' })
export class FeedService {
  constructor(private cloud: SupabaseService) {}

  private get db() {
    if (!this.cloud.client) throw new Error('Supabase não configurado');
    return this.cloud.client;
  }

  /**
   * Posts aprovados (de todos ou só de quem você segue), mais novos primeiro.
   * Os seus posts ainda em análise aparecem no topo (só para você).
   */
  async list(opts: { before?: string; onlyIds?: string[] } = {}): Promise<Post[]> {
    if (opts.onlyIds && !opts.onlyIds.length) return [];
    let q = this.db.from('posts').select(SELECT).eq('status', 'approved').order('created_at', { ascending: false }).limit(FEED_PAGE);
    if (opts.before) q = q.lt('created_at', opts.before);
    if (opts.onlyIds) q = q.in('user_id', opts.onlyIds);
    const { data, error } = await q;
    if (error) throw error;
    return (data as unknown as PostRow[]).map(fromRow);
  }

  /** Seus posts que ainda não foram aprovados (a moderação falhou ou ainda não rodou). */
  async myPending(): Promise<Post[]> {
    const uid = this.cloud.userId;
    if (!uid) return [];
    const { data, error } = await this.db.from('posts').select(SELECT).eq('user_id', uid).eq('status', 'pending').order('created_at', { ascending: false });
    if (error) throw error;
    return (data as unknown as PostRow[]).map(fromRow);
  }

  async publish(dataUrl: string, caption: string): Promise<PublishResult> {
    const uid = this.cloud.userId;
    if (!uid) throw new Error('not signed in');
    const id = crypto.randomUUID();
    const path = `${uid}/${id}.jpg`;
    const blob = await (await fetch(dataUrl)).blob();

    const upload = await this.db.storage.from('post-pending').upload(path, blob, { contentType: 'image/jpeg' });
    if (upload.error) throw upload.error;
    const insert = await this.db.from('posts').insert({ id, caption: caption.trim().slice(0, 500), pending_path: path });
    if (insert.error) {
      await this.db.storage.from('post-pending').remove([path]);
      throw insert.error;
    }
    return this.moderate(id);
  }

  /** Pede (de novo) a análise de um post seu. */
  async moderate(id: string): Promise<PublishResult> {
    const { data, error } = await this.db.functions.invoke<{ status?: string }>('moderate-post', { body: { post_id: id } });
    if (error) {
      console.warn('[Bookverse] Moderação indisponível:', error);
      return 'pending';
    }
    return data?.status === 'approved' ? 'approved' : data?.status === 'rejected' ? 'rejected' : 'pending';
  }

  async remove(post: Post): Promise<void> {
    const { error } = await this.db.from('posts').delete().eq('id', post.id);
    if (error) throw error;
    const uid = this.cloud.userId;
    if (!uid) return;
    // Apaga a foto também (ignora erro: o post já sumiu)
    await this.db.storage.from('post-pending').remove([`${uid}/${post.id}.jpg`]);
    await this.db.storage.from('post-images').remove([`${uid}/${post.id}.jpg`]);
  }

  async report(post: Post): Promise<void> {
    const { error } = await this.db.from('post_reports').insert({ post_id: post.id });
    // Já denunciado antes: tudo bem
    if (error && error.code !== '23505') throw error;
  }
}
