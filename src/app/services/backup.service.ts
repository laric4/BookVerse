import { Injectable } from '@angular/core';
import { LibraryService } from './library.service';
import { ListsService } from './lists.service';
import { ProfileService } from './profile.service';
import { SocialService } from './social.service';
import { isObject } from './storage';

export interface ImportResult {
  books: number;
  lists: number;
  friends: number;
}

/** Exporta/importa tudo o que o Bookverse guarda no navegador em um único arquivo JSON. */
@Injectable({ providedIn: 'root' })
export class BackupService {
  constructor(
    private library: LibraryService,
    private lists: ListsService,
    private profile: ProfileService,
    private social: SocialService,
  ) {}

  export(): string {
    return JSON.stringify(
      {
        app: 'bookverse',
        version: 2,
        exportedAt: new Date().toISOString(),
        profile: this.profile.value,
        entries: this.library.all(),
        lists: this.lists.all(),
        friends: this.social.all(),
        likedReviews: this.social.likedReviews(),
      },
      null,
      2,
    );
  }

  import(json: string): ImportResult {
    const data: unknown = JSON.parse(json);

    // Backup da versão 1 era só a lista de livros
    if (Array.isArray(data)) {
      return { books: this.library.merge(data), lists: 0, friends: 0 };
    }
    if (!isObject(data) || (data['app'] !== 'bookverse' && data['app'] !== 'marcador')) throw new Error('Formato inválido');

    if (data['profile']) this.profile.restore(data['profile']);
    return {
      books: this.library.merge(data['entries']),
      lists: this.lists.merge(data['lists']),
      friends: this.social.merge(data['friends'], data['likedReviews']),
    };
  }

  download(): void {
    const blob = new Blob([this.export()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bookverse-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }
}
