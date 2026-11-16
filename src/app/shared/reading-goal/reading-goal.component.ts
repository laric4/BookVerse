import { Component, ChangeDetectionStrategy } from '@angular/core';
import { combineLatest, map } from 'rxjs';
import { LibraryService } from '../../services/library.service';
import { ProfileService } from '../../services/profile.service';

/** Texto de ritmo como chave de tradução + número, para trocar de idioma sem recalcular. */
interface Pace {
  key: string;
  n: number;
  plural: boolean;
}

@Component({
    selector: 'app-reading-goal',
    templateUrl: './reading-goal.component.html',
    styleUrls: ['./reading-goal.component.css'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class ReadingGoalComponent {
  readonly year = new Date().getFullYear();
  editing = false;

  readonly vm$ = combineLatest([this.profile.profile$, this.library.entries$]).pipe(
    map(([profile, entries]) => {
      const target = profile.goals[String(this.year)] ?? 0;
      const read = entries.filter(
        (e) => e.status === 'lido' && e.dateRead?.startsWith(String(this.year)),
      ).length;
      return {
        target,
        read,
        percent: target ? Math.min(100, Math.round((read / target) * 100)) : 0,
        pace: target ? this.pace(read, target) : null,
      };
    }),
  );

  constructor(
    private profile: ProfileService,
    private library: LibraryService,
  ) {}

  save(value: string): void {
    this.profile.setGoal(this.year, Math.max(0, Math.floor(Number(value)) || 0));
    this.editing = false;
  }

  /** Compara com o ritmo esperado para a data de hoje. */
  private pace(read: number, target: number): Pace {
    if (read >= target) return { key: 'goal.done', n: 0, plural: false };
    const start = new Date(this.year, 0, 1).getTime();
    const end = new Date(this.year + 1, 0, 1).getTime();
    const expected = Math.floor(((Date.now() - start) / (end - start)) * target);
    const diff = read - expected;
    if (diff === 0) return { key: 'goal.onPace', n: 0, plural: false };
    return { key: diff > 0 ? 'goal.ahead' : 'goal.behind', n: Math.abs(diff), plural: true };
  }
}
