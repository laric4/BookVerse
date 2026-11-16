import { Pipe, PipeTransform } from '@angular/core';

/** 3.5 -> "★★★½" */
@Pipe({
    name: 'stars',
    standalone: false
})
export class StarsPipe implements PipeTransform {
  transform(rating: number | null | undefined): string {
    if (!rating) return '';
    const full = Math.floor(rating);
    return '★'.repeat(full) + (rating - full >= 0.5 ? '½' : '');
  }
}

/** 3 -> "🌶️🌶️🌶️" */
@Pipe({
    name: 'spice',
    standalone: false
})
export class SpicePipe implements PipeTransform {
  transform(level: number | null | undefined): string {
    return level ? '🌶️'.repeat(Math.min(5, level)) : '';
  }
}
