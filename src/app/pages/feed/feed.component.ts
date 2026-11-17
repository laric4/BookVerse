import { Component, ChangeDetectionStrategy } from '@angular/core';
import { I18nService } from '../../i18n/i18n.service';
import { MAX_CAPTION, Post } from '../../models/post.model';
import { initials } from '../../models/social.model';
import { FeedService } from '../../services/feed.service';
import { SupabaseService } from '../../services/supabase.service';
import { fitImage } from '../../shared/image';
import { ConfirmService } from '../../shared/confirm-dialog/confirm.service';

type Tab = 'todos' | 'seguindo';

@Component({
    selector: 'app-feed',
    templateUrl: './feed.component.html',
    styleUrls: ['./feed.component.css'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class FeedComponent {
  readonly initials = initials;
  readonly maxCaption = MAX_CAPTION;

  tab: Tab = 'todos';
  posts: Post[] = [];
  /** Seus posts que a moderação ainda não aprovou */
  pending: Post[] = [];
  loading = false;
  loadError = false;
  hasMore = false;

  // Novo post
  preview = '';
  caption = '';
  posting = false;
  /** Chave de tradução do aviso depois de publicar */
  postMessage = '';
  postMessageKind: 'ok' | 'error' | 'info' = 'info';

  /** Posts que você denunciou nesta visita (somem da tela na hora) */
  private readonly reported = new Set<string>();
  private loadToken = 0;

  constructor(
    readonly cloud: SupabaseService,
    private feed: FeedService,
    private i18n: I18nService,
    private confirm: ConfirmService,
  ) {
    void this.reload();
  }

  get myId(): string | null {
    return this.cloud.userId;
  }

  setTab(tab: Tab): void {
    if (tab === this.tab) return;
    this.tab = tab;
    void this.reload();
  }

  async reload(): Promise<void> {
    const token = ++this.loadToken;
    this.loading = true;
    this.loadError = false;
    try {
      const [posts, pending] = await Promise.all([this.fetchPage(), this.feed.myPending().catch(() => [])]);
      if (token !== this.loadToken) return;
      this.posts = posts;
      this.pending = pending;
    } catch (e) {
      console.warn('[Bookverse] Falha ao carregar o feed:', e);
      if (token === this.loadToken) this.loadError = true;
    } finally {
      if (token === this.loadToken) this.loading = false;
    }
  }

  async loadMore(): Promise<void> {
    const last = this.posts[this.posts.length - 1];
    if (!last || this.loading) return;
    this.loading = true;
    try {
      const more = await this.fetchPage(last.createdAt);
      this.posts = [...this.posts, ...more.filter((p) => !this.posts.some((x) => x.id === p.id))];
    } catch {
      this.loadError = true;
    } finally {
      this.loading = false;
    }
  }

  async pickPhoto(input: HTMLInputElement): Promise<void> {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    this.postMessage = '';
    try {
      this.preview = await fitImage(file);
    } catch {
      this.showMessage('feed.badImage', 'error');
    }
  }

  clearPhoto(): void {
    this.preview = '';
  }

  async publish(): Promise<void> {
    if (!this.preview || this.posting) return;
    this.posting = true;
    this.postMessage = '';
    try {
      const result = await this.feed.publish(this.preview, this.caption);
      if (result === 'rejected') {
        this.showMessage('feed.rejected', 'error');
      } else {
        this.showMessage(result === 'approved' ? 'feed.published' : 'feed.inReview', result === 'approved' ? 'ok' : 'info');
      }
      // Recusada ou não, o rascunho sai da tela (a foto recusada já foi apagada)
      this.preview = '';
      this.caption = '';
      if (result !== 'rejected') await this.reload();
    } catch (e) {
      console.warn('[Bookverse] Falha ao publicar:', e);
      this.showMessage('feed.publishError', 'error');
    } finally {
      this.posting = false;
    }
  }

  async retry(post: Post): Promise<void> {
    const result = await this.feed.moderate(post.id);
    if (result === 'rejected') this.showMessage('feed.rejected', 'error');
    else if (result === 'pending') this.showMessage('feed.stillReview', 'info');
    await this.reload();
  }

  async remove(post: Post): Promise<void> {
    const ok = await this.confirm.ask({
      title: this.i18n.t('feed.confirmDelete'),
      confirmText: this.i18n.t('feed.delete'),
      cancelText: this.i18n.t('common.cancel'),
      danger: true,
    });
    if (!ok) return;
    try {
      await this.feed.remove(post);
      this.posts = this.posts.filter((p) => p.id !== post.id);
      this.pending = this.pending.filter((p) => p.id !== post.id);
    } catch {
      this.showMessage('feed.deleteError', 'error');
    }
  }

  async report(post: Post): Promise<void> {
    const ok = await this.confirm.ask({
      title: this.i18n.t('feed.report'),
      message: this.i18n.t('feed.confirmReport'),
      confirmText: this.i18n.t('feed.report'),
      cancelText: this.i18n.t('common.cancel'),
      danger: true,
    });
    if (!ok) return;
    try {
      await this.feed.report(post);
      this.reported.add(post.id);
      this.posts = this.posts.filter((p) => !this.reported.has(p.id));
      this.showMessage('feed.reported', 'ok');
    } catch {
      this.showMessage('feed.reportError', 'error');
    }
  }

  /** "há 5 min", "há 2 dias"… no idioma escolhido */
  ago(iso: string): string {
    const diff = (new Date(iso).getTime() - Date.now()) / 1000;
    const rtf = new Intl.RelativeTimeFormat(this.i18n.locale, { numeric: 'auto' });
    const steps: [number, Intl.RelativeTimeFormatUnit][] = [
      [60, 'second'],
      [60, 'minute'],
      [24, 'hour'],
      [7, 'day'],
      [4.35, 'week'],
      [12, 'month'],
    ];
    let value = diff;
    for (const [size, unit] of steps) {
      if (Math.abs(value) < size) return rtf.format(Math.round(value), unit);
      value /= size;
    }
    return rtf.format(Math.round(value), 'year');
  }

  private async fetchPage(before?: string): Promise<Post[]> {
    const onlyIds = this.tab === 'seguindo' ? await this.cloud.followingIds() : undefined;
    const page = await this.feed.list({ before, onlyIds });
    this.hasMore = page.length >= 20;
    return page.filter((p) => !this.reported.has(p.id));
  }

  private showMessage(key: string, kind: 'ok' | 'error' | 'info'): void {
    this.postMessage = key;
    this.postMessageKind = kind;
  }
}
