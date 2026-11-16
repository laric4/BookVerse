import { Component, ChangeDetectionStrategy, ElementRef, HostListener } from '@angular/core';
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
  /** Menu da foto de perfil (editar perfil, configurações, sair) */
  meOpen = false;
  readonly initials = initials;
  readonly profile$ = this.profile.profile$;
  readonly theme$ = this.theme.theme$;

  readonly links = [
    { path: '/', label: 'nav.home', exact: true },
    { path: '/feed', label: 'nav.feed', exact: false },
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
    private host: ElementRef<HTMLElement>,
  ) {}

  /** Fecha o menu da foto ao clicar fora dele */
  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (!this.meOpen) return;
    const wrap = this.host.nativeElement.querySelector('.me-wrap');
    if (wrap && !wrap.contains(event.target as Node)) this.meOpen = false;
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.meOpen = false;
  }

  closeMenus(): void {
    this.meOpen = false;
    this.menuOpen = false;
  }

  signOut(): void {
    this.closeMenus();
    void this.cloud.signOut();
    this.router.navigate(['/']);
  }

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
