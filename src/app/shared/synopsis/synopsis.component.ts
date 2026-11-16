import { Component, Input, OnChanges, ChangeDetectionStrategy } from '@angular/core';
import { BehaviorSubject, combineLatest, map, of, startWith, switchMap } from 'rxjs';
import { I18nService } from '../../i18n/i18n.service';
import { TranslateService } from '../../services/translate.service';

interface SynopsisView {
  text: string;
  translated: boolean;
  translating: boolean;
  failed: boolean;
}

/**
 * Sinopse do livro. A Open Library só tem a sinopse original (quase sempre em inglês),
 * então em português ela é traduzida automaticamente, com opção de ver o original.
 */
@Component({
    selector: 'app-synopsis',
    templateUrl: './synopsis.component.html',
    styleUrls: ['./synopsis.component.css'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class SynopsisComponent implements OnChanges {
  @Input({ required: true }) text = '';

  private readonly text$ = new BehaviorSubject('');
  readonly showOriginal$ = new BehaviorSubject(false);

  readonly vm$ = combineLatest([this.text$, this.i18n.lang$, this.showOriginal$]).pipe(
    switchMap(([text, lang, original]) => {
      const plain: SynopsisView = { text, translated: false, translating: false, failed: false };
      if (!text || lang !== 'pt' || original) return of(plain);
      return this.translator.translate(text, 'en', 'pt').pipe(
        map((t): SynopsisView => (t ? { text: t, translated: true, translating: false, failed: false } : { ...plain, failed: true })),
        startWith<SynopsisView>({ ...plain, translating: true }),
      );
    }),
  );

  constructor(
    private i18n: I18nService,
    private translator: TranslateService,
  ) {}

  ngOnChanges(): void {
    this.showOriginal$.next(false);
    this.text$.next(this.text);
  }
}
