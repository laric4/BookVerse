import { Component, Input, ChangeDetectionStrategy } from '@angular/core';
import { I18nService } from '../../i18n/i18n.service';
import { coverUrl } from '../../models/book.model';
import { FeedItem } from '../../models/social.model';
import { SocialService } from '../../services/social.service';

/** Uma atividade de amigo: "Ana leu Dom Casmurro ★★★★ 🌶️🌶️" + resenha + curtir. */
@Component({
    selector: 'app-review-card',
    templateUrl: './review-card.component.html',
    styleUrls: ['./review-card.component.css'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class ReviewCardComponent {
  @Input({ required: true }) item!: FeedItem;
  /** Esconde capa e título quando o card já está na página do livro. */
  @Input() showBook = true;
  /** Esconde o nome quando o card já está na página do amigo. */
  @Input() showFriend = true;

  readonly coverUrl = coverUrl;

  constructor(
    private social: SocialService,
    private i18n: I18nService,
  ) {}

  get actionKey(): string {
    const { status, liked } = this.item.entry;
    return `review.action.${status ?? (liked ? 'liked' : 'logged')}`;
  }

  get date(): string {
    return this.i18n.date(this.item.entry.dateRead ?? this.item.entry.updatedAt.slice(0, 10));
  }

  get liked(): boolean {
    return this.social.isReviewLiked(this.item.friendId, this.item.entry.book.id);
  }

  toggleLike(): void {
    this.social.toggleReviewLike(this.item.friendId, this.item.entry.book.id);
  }
}
