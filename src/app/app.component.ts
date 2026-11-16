import { Component } from '@angular/core';
import { SyncService } from './services/sync.service';

@Component({
    selector: 'app-root',
    templateUrl: './app.component.html',
    styleUrls: ['./app.component.css'],
    standalone: false
})
export class AppComponent {
  constructor(sync: SyncService) {
    // Liga a sincronização com o Supabase (não faz nada se não estiver configurado)
    sync.start();
  }
}
