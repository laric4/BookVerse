import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { Profile } from '../models/social.model';
import { isObject, loadJson, saveJson, uid } from './storage';

const KEY = 'marcador:perfil:v1';

@Injectable({ providedIn: 'root' })
export class ProfileService {
  private readonly state = new BehaviorSubject<Profile>(this.load());
  readonly profile$ = this.state.asObservable();

  get value(): Profile {
    return this.state.value;
  }

  update(patch: Partial<Pick<Profile, 'name' | 'bio'>>): void {
    this.commit({ ...this.state.value, ...patch });
  }

  /** Define a meta de um ano; 0 remove a meta. */
  setGoal(year: number, target: number): void {
    const goals = { ...this.state.value.goals };
    if (target > 0) goals[String(year)] = Math.min(999, Math.floor(target));
    else delete goals[String(year)];
    this.commit({ ...this.state.value, goals });
  }

  /** Restaura um perfil vindo de backup (mantém o id, para os amigos continuarem reconhecendo). */
  restore(data: unknown): boolean {
    if (!isObject(data) || typeof data['id'] !== 'string') return false;
    const goals = isObject(data['goals']) ? (data['goals'] as Record<string, number>) : {};
    this.commit({
      id: data['id'],
      name: typeof data['name'] === 'string' ? data['name'] : '',
      bio: typeof data['bio'] === 'string' ? data['bio'] : '',
      goals,
    });
    return true;
  }

  private commit(p: Profile): void {
    this.state.next(p);
    saveJson(KEY, p);
  }

  private load(): Profile {
    const stored = loadJson<Profile | null>(KEY, null);
    if (stored?.id) return { ...stored, goals: stored.goals ?? {} };
    const fresh: Profile = { id: uid(), name: '', bio: '', goals: {} };
    saveJson(KEY, fresh);
    return fresh;
  }
}
