/**
 * Configuração do Supabase.
 * Pegue os valores no painel do Supabase: Project Settings → API (ou "Connect").
 * A chave "anon"/"publishable" é pública por natureza: a segurança fica nas regras (RLS) do banco.
 * Deixe vazio para usar o Bookverse só no navegador, sem conta.
 */
export const environment = {
  supabaseUrl: 'https://gfosjqdgojewthzyyjpg.supabase.co',
  supabaseAnonKey: 'sb_publishable_OLbYI0Oes5ZdmbpAjFhdkg_lx04rCc2',
};
