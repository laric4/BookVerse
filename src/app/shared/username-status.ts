import { Observable, catchError, debounceTime, distinctUntilChanged, from, map, of, startWith, switchMap } from 'rxjs';
import { USERNAME_PATTERN, normalizeUsername } from '../models/social.model';
import { SupabaseService } from '../services/supabase.service';

/** '' = campo vazio ou igual ao atual; as outras viram mensagens (chave `username.<status>`). */
export type UsernameStatus = '' | 'checking' | 'ok' | 'taken' | 'invalid' | 'error';

/**
 * Enquanto a pessoa digita o @, confere se segue as regras e se ninguém já usa.
 * `current` devolve o @ que a pessoa já tem (não conta como "em uso").
 */
export function usernameStatus$(typed$: Observable<string>, cloud: SupabaseService, current: () => string = () => ''): Observable<UsernameStatus> {
  return typed$.pipe(
    map(normalizeUsername),
    distinctUntilChanged(),
    debounceTime(350),
    switchMap((u): Observable<UsernameStatus> => {
      if (!u || u === current()) return of('');
      if (!USERNAME_PATTERN.test(u)) return of('invalid');
      return from(cloud.usernameAvailable(u)).pipe(
        map((free): UsernameStatus => (free ? 'ok' : 'taken')),
        catchError(() => of<UsernameStatus>('error')),
        startWith<UsernameStatus>('checking'),
      );
    }),
  );
}
