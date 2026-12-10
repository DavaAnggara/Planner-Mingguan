// Supabase Edge Function: kirim-pengingat
// Deploy: supabase functions deploy kirim-pengingat --no-verify-jwt
import { createClient } from 'npm:@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } })
const EMOJI: Record<string, string> = { unik: '✨', lucu: '😆', sarkas: '😏', motivasi: '💪' }

function waktuLokal(tz: string, d: Date) {
  const f = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hour12: false,
  })
  const p = Object.fromEntries(f.formatToParts(d).map((x) => [x.type, x.value]))
  return { tgl: `${p.year}-${p.month}-${p.day}`, jam: `${p.hour === '24' ? '00' : p.hour}:${p.minute}` }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })

  webpush.setVapidDetails(
    Deno.env.get('VAPID_SUBJECT')!, Deno.env.get('VAPID_PUBLIC_KEY')!, Deno.env.get('VAPID_PRIVATE_KEY')!,
  )
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)

  async function kirim(userId: string, n: { judul: string; teks: string; tag: string }) {
    const { data: subs } = await admin.from('push_subscriptions').select('*').eq('user_id', userId)
    let ok = 0
    for (const s of subs ?? []) {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify(n), { TTL: 300 },
        )
        ok++
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode
        if (code === 404 || code === 410) await admin.from('push_subscriptions').delete().eq('id', s.id)
      }
    }
    return ok
  }

  let body: { uji?: boolean } = {}
  try { body = await req.json() } catch (_) { /* kosong */ }

  // Mode uji: dipanggil dari aplikasi oleh pengguna yang sudah login
  if (body.uji) {
    const token = (req.headers.get('Authorization') ?? '').replace('Bearer ', '')
    const { data: { user } } = await admin.auth.getUser(token)
    if (!user) return json({ error: 'unauthorized' }, 401)
    const terkirim = await kirim(user.id, {
      judul: '✅ Uji push berhasil', teks: 'Notifikasi dari server sampai ke perangkat ini.', tag: 'uji',
    })
    return json({ terkirim })
  }

  // Mode penjadwal (cron tiap menit)
  if (req.headers.get('x-cron-secret') !== Deno.env.get('CRON_SECRET')) return json({ error: 'unauthorized' }, 401)

  const { data: rows } = await admin.from('planner_reminders').select('user_id,tz,items')
  const now = new Date()
  let total = 0
  for (const r of rows ?? []) {
    let w
    try { w = waktuLokal(r.tz || 'Asia/Jakarta', now) } catch (_) { w = waktuLokal('Asia/Jakarta', now) }
    const jatuhTempo = (r.items ?? []).filter((i: Record<string, string>) =>
      i.jam === w.jam && (i.ulang !== 'sekali' || i.tanggal === w.tgl))
    for (const i of jatuhTempo) {
      const teks = Array.isArray(i.teks) && i.teks.length
        ? i.teks[Math.floor(Math.random() * i.teks.length)] : 'Waktunya cek rencanamu.'
      total += await kirim(r.user_id, {
        judul: `${EMOJI[i.gaya] ?? '🔔'} ${i.judul}`, teks, tag: `${i.id}-${w.tgl}`,
      })
    }
  }
  return json({ terkirim: total })
})
