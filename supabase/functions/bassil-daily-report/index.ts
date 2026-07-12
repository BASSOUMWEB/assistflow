// Rapport de sécurité quotidien de BASSIL à destination de LUNA : agrège les événements des
// dernières 24h et les enregistre dans security_reports (lu par le dashboard).
//
// Déploiement : supabase functions deploy bassil-daily-report
// Secrets requis : SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY (le rôle service est nécessaire
// pour lire security_events, qui n'autorise aucune lecture publique).
//
// Planification recommandée (SQL editor Supabase, extensions pg_cron + pg_net à activer) :
//   select cron.schedule('bassil-daily-report', '0 6 * * *',
//     $$ select net.http_post(
//          url := 'https://<project-ref>.functions.supabase.co/bassil-daily-report',
//          headers := jsonb_build_object('Authorization', 'Bearer <service-role-key>')
//        ) $$);

import { createClient } from 'npm:@supabase/supabase-js@2'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
    return new Response(
      JSON.stringify({ error: 'SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY ne sont pas configurées.' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }

  const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY)
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()

  const { data: events, error: eventsError } = await supabase
    .from('security_events')
    .select('type, severity')
    .gte('created_at', since)

  if (eventsError) {
    return new Response(JSON.stringify({ error: eventsError.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  const eventsCount = events?.length ?? 0
  const lockoutsCount = events?.filter((e) => e.type === 'lockout').length ?? 0
  const highSeverityCount = events?.filter((e) => e.severity === 'high').length ?? 0

  const summary =
    eventsCount === 0
      ? 'BASSIL à LUNA : journée calme, aucune activité suspecte détectée sur les dernières 24 heures.'
      : `BASSIL à LUNA : ${eventsCount} événement(s) de sécurité sur les dernières 24 heures, dont ${lockoutsCount} blocage(s) automatique(s) et ${highSeverityCount} alerte(s) de haute sévérité.`

  const { error: insertError } = await supabase.from('security_reports').insert({
    summary,
    events_count: eventsCount,
    lockouts_count: lockoutsCount,
  })

  if (insertError) {
    return new Response(JSON.stringify({ error: insertError.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  return new Response(JSON.stringify({ summary }), {
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
})
