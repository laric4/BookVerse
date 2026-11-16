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
  }

  override updateTitle(snapshot: RouterStateSnapshot): void {
    const key = this.buildTitle(snapshot);
    if (key) this.title.setTitle(`${this.i18n.t(key)} · Bookverse`);
  }
}
