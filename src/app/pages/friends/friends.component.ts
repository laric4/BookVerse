import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { map } from 'rxjs';
import { initials } from '../../models/social.model';
import { LibraryService } from '../../services/library.service';
import { ProfileService } from '../../services/profile.service';
import { encodeProfile } from '../../services/share-codec';
import { SocialService } from '../../services/social.service';

@Component({
  selector: 'app-friends',
  templateUrl: './friends.component.html',
  styleUrls: ['./friends.component.css'],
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
  ) {}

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
    const code = await encodeProfile(this.profile.value, this.library.all());
    this.shareLink = `${location.origin}/convite#${code}`;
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
    const code = raw.includes('#') ? raw.slice(raw.indexOf('#') + 1) : raw;
    if (code.length < 20) {
      this.addError = 'friends.badLink';
      return;
    }
    this.addError = '';
    this.router.navigate(['/convite'], { fragment: code });
  }
}
