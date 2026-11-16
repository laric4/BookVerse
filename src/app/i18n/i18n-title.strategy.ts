import { Injectable } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';
import { I18nService } from './i18n.service';

/** O `title` das rotas é uma chave de tradução; aqui vira "Texto · Bookverse". */
@Injectable({ providedIn: 'root' })
export class I18nTitleStrategy extends TitleStrategy {
  constructor(
    private title: Title,
    private i18n: I18nService,
  ) {
    super();
    // Ao trocar o idioma, traduz também o título da aba da página atual
    this.i18n.lang$.subscribe(() => this.apply());
  }

  private key: string | undefined;

  override updateTitle(snapshot: RouterStateSnapshot): void {
    this.key = this.buildTitle(snapshot);
    this.apply();
  }

  private apply(): void {
    if (this.key) this.title.setTitle(`${this.i18n.t(this.key)} · Bookverse`);
  }
}
