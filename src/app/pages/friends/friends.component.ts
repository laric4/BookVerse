import { Component, ChangeDetectionStrategy } from '@angular/core';
import { Router } from '@angular/router';
import { map } from 'rxjs';
import { initials } from '../../models/social.model';
import { LibraryService } from '../../services/library.service';
import { ProfileService } from '../../services/profile.service';
import { encodeProfile } from '../../services/share-codec';
import { SocialService } from '../../services/social.service';
import { SupabaseService } from '../../services/supabase.service';

@Component({
    selector: 'app-friends',
    templateUrl: './friends.component.html',
    styleUrls: ['./friends.component.css'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class FriendsComponent {
  readonly initials = initials;
  readonly profile$ = this.profile.profile$;
  readonly friends$ = this.social.friends$;
  readonly feed$ = this.social.feed$.pipe(map((items) => items.slice(0, 40)));

  editingProfile = false;
  shareLink = '';
  /** Chaves de tradução das mensagens */
  shareMessage = '';
  addError = '';

  constructor(
    private profile: ProfileService,
    private library: LibraryService,
    private social: SocialService,
    private router: Router,
    private cloud: SupabaseService,
  ) {
    // Com conta, traz as leituras mais recentes de quem você segue
    void this.social.refresh();
  }

  saveProfile(name: string, bio: string): void {
    this.profile.update({ name: name.trim(), bio: bio.trim() });
    this.editingProfile = false;
    this.shareLink = '';
  }

  async generateLink(): Promise<void> {
    if (!this.profile.value.name.trim()) {
      this.editingProfile = true;
      this.shareMessage = 'friends.needName';
      return;
    }
    // Com conta, o link aponta para o perfil na nuvem (sempre atualizado); sem conta, leva uma cópia da estante
    if (this.cloud.userId) {
      this.shareLink = `${location.origin}/u/${this.cloud.userId}`;
    } else {
      const code = await encodeProfile(this.profile.value, this.library.all());
      this.shareLink = `${location.origin}/convite#${code}`;
    }
    this.shareMessage = '';
  }

  async copy(input: HTMLInputElement): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.shareLink);
    } catch {
      input.select();
      document.execCommand('copy');
    }
    this.shareMessage = 'friends.copied';
  }

  /** Aceita o link inteiro ou só o código depois do "#". */
  openFriendLink(value: string): void {
    const raw = value.trim();
    const user = raw.match(/\/u\/([0-9a-f-]{36})/i);
    if (user) {
      this.addError = '';
      this.router.navigate(['/u', user[1]]);
      return;
    }
    const code = raw.includes('#') ? raw.slice(raw.indexOf('#') + 1) : raw;
    if (code.length < 20) {
      this.addError = 'friends.badLink';
      return;
    }
    this.addError = '';
    this.router.navigate(['/convite'], { fragment: code });
  }
}
