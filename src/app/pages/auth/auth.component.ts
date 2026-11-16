import { Component, ChangeDetectionStrategy } from '@angular/core';
import { Router } from '@angular/router';
import { AuthError } from '@supabase/supabase-js';
import { Subject } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { USERNAME_PATTERN, normalizeUsername } from '../../models/social.model';
import { SupabaseService } from '../../services/supabase.service';
import { UsernameStatus, usernameStatus$ } from '../../shared/username-status';

type Mode = 'entrar' | 'criar' | 'link';

/** Traduz as mensagens de erro mais comuns do Supabase para chaves do dicionário. */
function errorKey(error: AuthError): string {
  const msg = error.message.toLowerCase();
  if (msg.includes('invalid login credentials')) return 'auth.err.credentials';
  if (msg.includes('email not confirmed')) return 'auth.err.notConfirmed';
  if (msg.includes('already registered') || msg.includes('already been registered')) return 'auth.err.exists';
  if (msg.includes('password') && (msg.includes('least') || msg.includes('weak'))) return 'auth.err.weakPassword';
  if (msg.includes('rate limit') || error.status === 429) return 'auth.err.rateLimit';
  if (msg.includes('signups not allowed') || msg.includes('user not found')) return 'auth.err.noAccount';
  return 'auth.err.generic';
}

@Component({
    selector: 'app-auth',
    templateUrl: './auth.component.html',
    styleUrls: ['./auth.component.css'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class AuthComponent {
  mode: Mode = 'entrar';
  busy = false;
  showPassword = false;
  readonly usernameTyped$ = new Subject<string>();
  usernameStatus: UsernameStatus = '';
  /** Chave de tradução da mensagem */
  error = '';
  errorDetail = '';
  info = '';

  constructor(
    readonly cloud: SupabaseService,
    private router: Router,
  ) {
    usernameStatus$(this.usernameTyped$, cloud)
      .pipe(takeUntilDestroyed())
      .subscribe((s) => (this.usernameStatus = s));
  }

  setMode(mode: Mode): void {
    this.mode = mode;
    this.error = this.errorDetail = this.info = '';
  }

  async submit(email: string, password: string, name: string, rawUsername: string): Promise<void> {
    email = email.trim();
    if (!email || (this.mode !== 'link' && !password)) return;
    const username = normalizeUsername(rawUsername);
    this.error = this.errorDetail = this.info = '';
    if (this.mode === 'criar' && !USERNAME_PATTERN.test(username)) {
      this.error = 'username.invalid';
      return;
    }
    this.busy = true;
    try {
      if (this.mode === 'criar' && !(await this.cloud.usernameAvailable(username))) {
        this.error = 'username.taken';
        return;
      }
      if (this.mode === 'entrar') {
        const err = await this.cloud.signIn(email, password);
        if (err) return this.fail(err);
        this.router.navigate(['/perfil']);
      } else if (this.mode === 'criar') {
        const { error, needsConfirmation } = await this.cloud.signUp(email, password, name.trim(), username);
        if (error) return this.fail(error);
        if (needsConfirmation) this.info = 'auth.checkEmail';
        else this.router.navigate(['/perfil']);
      } else {
        const err = await this.cloud.sendMagicLink(email);
        if (err) return this.fail(err);
        this.info = 'auth.linkSent';
      }
    } catch (e) {
      this.error = 'auth.err.network';
      this.errorDetail = e instanceof Error ? e.message : '';
    } finally {
      this.busy = false;
    }
  }

  private fail(err: AuthError): void {
    this.error = errorKey(err);
    this.errorDetail = this.error === 'auth.err.generic' ? err.message : '';
  }
}
