import { Component, ChangeDetectionStrategy } from '@angular/core';
import { combineLatest, map } from 'rxjs';
import { LibraryService } from '../../services/library.service';
import { ProfileService } from '../../services/profile.service';

/** Texto de ritmo como chave de tradução + número, para trocar de idioma sem recalcular. */
interface Pace {
  key: string;
  n: number;
  plural: boolean;
  params?: Record<string, number>;
}

const DAY = 24 * 60 * 60 * 1000;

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

  /**
   * Quanto falta e em que ritmo, contando a partir de hoje.
   * (Comparar com 1º de janeiro deixava quem cria a meta no meio do ano "atrasado" logo de cara.)
   */
  private pace(read: number, target: number): Pace {
    const left = target - read;
    if (left <= 0) return { key: 'goal.done', n: 0, plural: false };
    const daysLeft = Math.max(1, Math.ceil((new Date(this.year + 1, 0, 1).getTime() - Date.now()) / DAY));
    // Perto do fim do ano o ritmo semanal é mais útil; antes disso, o mensal
    const byWeek = daysLeft < 60;
    const periods = byWeek ? Math.max(1, daysLeft / 7) : daysLeft / 30.44;
    const rate = left / periods;
    if (rate < 1) return { key: 'goal.left', n: left, plural: true };
    return {
      key: byWeek ? 'goal.leftWeek' : 'goal.leftMonth',
      n: left,
      plural: true,
      params: { rate: Math.round(rate) },
    };
  }
}
