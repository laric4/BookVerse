// Bookverse: moderação das fotos do feed (Supabase Edge Function "moderate-post").
//
// O site chama esta função logo depois de enviar a foto para o bucket privado "post-pending".
// Ela manda a foto (e a legenda) para a API gratuita de moderação da OpenAI e:
//   - se for imprópria → apaga a foto e o post;
//   - se estiver ok    → copia para o bucket público "post-images" e marca o post como aprovado.
//
// Configuração (painel do Supabase → Edge Functions → Secrets):
//   OPENAI_API_KEY = sua chave da OpenAI (https://platform.openai.com/api-keys)
// SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY já existem automaticamente dentro das funções.

import { createClient } from 'jsr:@supabase/supabase-js@2';
import { encodeBase64 } from 'jsr:@std/encoding@1/base64';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

/**
 * Além do "flagged" da OpenAI, barramos com mais rigor (0 a 1; menor = mais rígido).
 * O feed é aberto para todo mundo, então conteúdo sexual e violência explícita são barrados cedo.
 */
const STRICT: Record<string, number> = {
  sexual: 0.3,
  'sexual/minors': 0.05,
  'violence/graphic': 0.3,
  'self-harm': 0.3,
  'self-harm/intent': 0.2,
  'self-harm/instructions': 0.2,
  hate: 0.4,
  'hate/threatening': 0.3,
  harassment: 0.6,
  'harassment/threatening': 0.4,
  'illicit/violent': 0.4,
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ status: 'error', reason: 'method' }, 405);

  const openaiKey = Deno.env.get('OPENAI_API_KEY');
  if (!openaiKey) return json({ status: 'pending', reason: 'missing_openai_key' }, 500);

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  });

  // Quem está chamando (só o dono do post pode pedir a análise)
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  const { data: auth } = await admin.auth.getUser(token);
  const user = auth?.user;
  if (!user) return json({ status: 'error', reason: 'unauthorized' }, 401);

  let postId = '';
  try {
    postId = String((await req.json())?.post_id ?? '');
  } catch {
    return json({ status: 'error', reason: 'bad_request' }, 400);
  }

  const { data: post } = await admin.from('posts').select('*').eq('id', postId).maybeSingle();
  if (!post || post.user_id !== user.id) return json({ status: 'error', reason: 'not_found' }, 404);
  if (post.status === 'approved') return json({ status: 'approved', image_url: post.image_url });

  const path: string = post.pending_path ?? '';
  if (!path.startsWith(`${user.id}/`)) return json({ status: 'error', reason: 'bad_path' }, 400);

  const { data: file, error: downloadError } = await admin.storage.from('post-pending').download(path);
  if (downloadError || !file) return json({ status: 'error', reason: 'image_missing' }, 400);

  const bytes = new Uint8Array(await file.arrayBuffer());
  const mime = file.type || 'image/jpeg';
  const input: unknown[] = [{ type: 'image_url', image_url: { url: `data:${mime};base64,${encodeBase64(bytes)}` } }];
  if (String(post.caption ?? '').trim()) input.push({ type: 'text', text: post.caption });

  const res = await fetch('https://api.openai.com/v1/moderations', {
    method: 'POST',
    headers: { Authorization: `Bearer ${openaiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: 'omni-moderation-latest', input }),
  });
  if (!res.ok) {
    // Na dúvida, a foto continua escondida ("em análise") e dá para tentar de novo depois
    console.error('Falha na moderação:', res.status, await res.text());
    return json({ status: 'pending', reason: 'moderation_unavailable' }, 502);
  }

  const result = (await res.json())?.results?.[0];
  const scores: Record<string, number> = result?.category_scores ?? {};
  const tooHigh = Object.entries(STRICT).filter(([cat, limit]) => (scores[cat] ?? 0) >= limit).map(([cat]) => cat);
  const rejected = !!result?.flagged || tooHigh.length > 0;

  if (rejected) {
    await admin.storage.from('post-pending').remove([path]);
    await admin.from('posts').delete().eq('id', post.id);
    console.log('Post recusado', post.id, tooHigh);
    return json({ status: 'rejected' });
  }

  const publicPath = `${user.id}/${post.id}.${mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg'}`;
  const { error: uploadError } = await admin.storage
    .from('post-images')
    .upload(publicPath, bytes, { contentType: mime, cacheControl: '31536000', upsert: true });
  if (uploadError) {
    console.error('Falha ao publicar a foto:', uploadError);
    return json({ status: 'pending', reason: 'publish_failed' }, 500);
  }
  const imageUrl = admin.storage.from('post-images').getPublicUrl(publicPath).data.publicUrl;

  await admin.from('posts').update({ status: 'approved', image_url: imageUrl, pending_path: null }).eq('id', post.id);
  await admin.storage.from('post-pending').remove([path]);

  return json({ status: 'approved', image_url: imageUrl });
});
