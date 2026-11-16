import { Component, ChangeDetectionStrategy } from '@angular/core';
import { Router } from '@angular/router';
import { Lang } from '../i18n/dictionary';
import { I18nService } from '../i18n/i18n.service';
import { initials } from '../models/social.model';
import { ProfileService } from '../services/profile.service';
import { SupabaseService } from '../services/supabase.service';
import { ThemeService } from '../services/theme.service';

@Component({
    selector: 'app-nav-bar',
    templateUrl: './nav-bar.component.html',
    styleUrls: ['./nav-bar.component.css'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class NavBarComponent {
  menuOpen = false;
  readonly initials = initials;
  readonly profile$ = this.profile.profile$;
  readonly theme$ = this.theme.theme$;

  readonly links = [
    { path: '/', label: 'nav.home', exact: true },
    { path: '/buscar', label: 'nav.search', exact: false },
    { path: '/estante', label: 'nav.shelf', exact: false },
    { path: '/diario', label: 'nav.diary', exact: false },
    { path: '/listas', label: 'nav.lists', exact: false },
    { path: '/amigos', label: 'nav.friends', exact: false },
  ];

  readonly langs: { code: Lang; label: string; name: string }[] = [
    { code: 'pt', label: 'PT', name: 'Português' },
    { code: 'en', label: 'EN', name: 'English' },
  ];

  constructor(
    private router: Router,
    readonly i18n: I18nService,
    private profile: ProfileService,
    private theme: ThemeService,
    readonly cloud: SupabaseService,
  ) {}

  toggleTheme(): void {
    this.theme.toggle();
  }

  setLang(lang: Lang): void {
    this.i18n.setLang(lang);
  }

  search(event: Event, input: HTMLInputElement): void {
    event.preventDefault();
    const q = input.value.trim();
    if (!q) return;
    this.router.navigate(['/buscar'], { queryParams: { q } });
    input.value = '';
    this.menuOpen = false;
  }
}
