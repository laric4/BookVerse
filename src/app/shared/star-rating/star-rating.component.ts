import { Component, EventEmitter, Input, Output, ChangeDetectionStrategy } from '@angular/core';

@Component({
    selector: 'app-star-rating',
    templateUrl: './star-rating.component.html',
    styleUrls: ['./star-rating.component.css'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class StarRatingComponent {
  @Input() rating = 0;
  @Output() ratingChange = new EventEmitter<number>();

  readonly stars = [1, 2, 3, 4, 5];
  hover: number | null = null;

  get shown(): number {
    return this.hover ?? this.rating;
  }

  fill(star: number): number {
    return Math.max(0, Math.min(1, this.shown - (star - 1))) * 100;
  }

  /** Clicar na nota atual remove a nota, como no Letterboxd. */
  select(value: number): void {
    this.ratingChange.emit(value === this.rating ? 0 : value);
  }
}
