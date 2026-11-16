import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { filter, map, take } from 'rxjs';
import { SupabaseService } from './supabase.service';

/**
 * Páginas que exigem conta (ex.: /perfil). Espera o Supabase descobrir se há sessão
 * e, se não houver, leva para /entrar. Sem Supabase configurado, deixa passar.
 */
export const authGuard: CanActivateFn = () => {
  const cloud = inject(SupabaseService);
  const router = inject(Router);
  if (!cloud.enabled) return true;
  return cloud.ready$.pipe(
    filter(Boolean),
    take(1),
    map(() => (cloud.user$.value ? true : router.createUrlTree(['/entrar']))),
  );
};
