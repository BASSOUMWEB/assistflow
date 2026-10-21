// Outil de VÉRIFICATION VISUELLE (hors dépôt) : pilote Chrome sans interface via le protocole DevTools,
// charge le VRAI site local (http://localhost:5173), et enregistre des captures d'écran.
// Pour les pages protégées, il injecte dans CE navigateur de test une fausse session et répond lui-même
// aux appels Supabase (aucun appel réel, aucun compte réel, aucune donnée touchée). Les données d'exemple
// ne servent qu'à juger la mise en page ; elles ne sont dans aucun fichier du produit.
//
// Usage : node shoot.mjs <sortie.png> <chemin> [largeur] [hauteur] [mobile] [theme] [donnees:empty|filled] [attenteMs]
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const [out, route = '/', width = '1440', height = '900', mobile = 'no', theme = 'light', dataMode = 'filled', waitMs = '2500'] = process.argv.slice(2)
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const SUPA = 'https://mpfzjodvooqsgldswenu.supabase.co'
const PORT = 9300 + Math.floor(Math.random() * 500)
const userDir = fs.mkdtempSync(path.join(os.tmpdir(), 'luna-shot-'))

const chrome = spawn(
  CHROME,
  [
    '--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${userDir}`, '--no-first-run', '--no-default-browser-check',
    '--hide-scrollbars', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist', 'about:blank',
  ],
  { stdio: 'ignore' }
)

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
async function waitForChrome() {
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${PORT}/json/list`)
      const list = await r.json()
      const page = list.find((t) => t.type === 'page')
      if (page) return page.webSocketDebuggerUrl
    } catch {
      /* pas encore prêt */
    }
    await sleep(250)
  }
  throw new Error('Chrome ne répond pas')
}

const b64url = (o) => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url')
const fakeJwt = `${b64url({ alg: 'HS256', typ: 'JWT' })}.${b64url({ sub: '00000000-0000-4000-8000-000000000001', role: 'authenticated', aud: 'authenticated', exp: 4102444800 })}.${b64url('sig')}`
const fakeUser = { id: '00000000-0000-4000-8000-000000000001', aud: 'authenticated', role: 'authenticated', email: 'test@example.com', app_metadata: {}, user_metadata: { first_name: 'Hawa' }, created_at: '2026-01-01T00:00:00Z' }
const session = { access_token: fakeJwt, refresh_token: 'test', token_type: 'bearer', expires_in: 3600000, expires_at: 4102444800, user: fakeUser }

const now = Date.now()
const iso = (offset) => new Date(now + offset).toISOString()
const SAMPLE = {
  profiles: { id: fakeUser.id, first_name: 'Hawa', plan: 'pro', onboarding_completed: true, mode: 'pro', trial_ends_at: null, last_seen_at: iso(-3600000) },
  luna_projects: [
    { id: 'p1', name: 'Lancement boutique en ligne', description: 'Catalogue, paiement mobile et premières publicités', created_at: iso(-86400000 * 3) },
    { id: 'p2', name: 'Programme de fidélité', description: null, created_at: iso(-86400000 * 8) },
    { id: 'p3', name: 'Recrutement assistante', description: 'Trois entretiens à planifier', created_at: iso(-86400000 * 12) },
  ],
  luna_tasks: [
    { id: 't1', title: 'Envoyer le devis à la boulangerie', status: 'a_faire', priority: 'haute', due_date: iso(86400000), created_at: iso(-1000) },
    { id: 't2', title: 'Préparer les photos du catalogue', status: 'a_faire', priority: 'normale', due_date: iso(86400000 * 3), created_at: iso(-2000) },
    { id: 't3', title: 'Relancer le fournisseur', status: 'a_faire', priority: 'normale', due_date: null, created_at: iso(-3000) },
  ],
  appointments: [
    { id: 'a1', title: 'Appel avec M. Diop', starts_at: iso(7200000), location: 'Dakar', status: 'confirme', created_at: iso(-1000) },
    { id: 'a2', title: 'Déjeuner partenaires', starts_at: iso(86400000 + 3600000), location: 'Almadies', status: 'en_attente', party_size: 4, created_at: iso(-2000) },
  ],
  luna_chats: [
    { id: 'c1', title: 'Idées de publications', created_at: iso(-3600000) },
    { id: 'c2', title: 'Plan de la semaine', created_at: iso(-86400000 * 2) },
  ],
  luna_conversations: [
    { message: "Peux-tu résumer ma journée ?", response: "Bien sûr ! Tu as 3 tâches à faire dont une prioritaire (le devis pour la boulangerie) et 2 rendez-vous : un appel avec M. Diop dans 2 heures, puis un déjeuner demain.", created_at: iso(-600000) },
    { message: "Ajoute une tâche : relancer le fournisseur", response: "C’est noté, j’ai ajouté « Relancer le fournisseur » à tes tâches.", created_at: iso(-300000) },
  ],
  luna_opportunities: [],
}

const cors = [
  { name: 'access-control-allow-origin', value: '*' },
  { name: 'access-control-allow-headers', value: '*' },
  { name: 'access-control-allow-methods', value: '*' },
  { name: 'access-control-expose-headers', value: 'content-range' },
]

const ws = new WebSocket(await waitForChrome())
let nextId = 1
const pending = new Map()
const listeners = []
ws.onmessage = (event) => {
  const msg = JSON.parse(event.data)
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id)
    pending.delete(msg.id)
    msg.error ? reject(new Error(JSON.stringify(msg.error))) : resolve(msg.result)
  } else if (msg.method) listeners.forEach((l) => l(msg))
}
await new Promise((r) => (ws.onopen = r))
const send = (method, params = {}) =>
  new Promise((resolve, reject) => {
    const id = nextId++
    pending.set(id, { resolve, reject })
    ws.send(JSON.stringify({ id, method, params }))
  })

const consoleErrors = []
listeners.push((msg) => {
  if (msg.method === 'Runtime.exceptionThrown') consoleErrors.push('EXCEPTION ' + (msg.params.exceptionDetails.exception?.description ?? msg.params.exceptionDetails.text))
  if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') consoleErrors.push('console.error ' + msg.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 220))
  if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') consoleErrors.push('log ' + msg.params.entry.text.slice(0, 200) + ' ' + (msg.params.entry.url ?? ''))
})

// Réponses simulées de Supabase (uniquement dans ce navigateur de test)
listeners.push(async (msg) => {
  if (msg.method !== 'Fetch.requestPaused') return
  const { requestId, request } = msg.params
  const url = new URL(request.url)
  const fulfill = (status, body, extra = []) =>
    send('Fetch.fulfillRequest', {
      requestId,
      responseCode: status,
      responseHeaders: [...cors, { name: 'content-type', value: 'application/json' }, ...extra],
      body: Buffer.from(JSON.stringify(body)).toString('base64'),
    })
  try {
    if (request.method === 'OPTIONS') return await send('Fetch.fulfillRequest', { requestId, responseCode: 204, responseHeaders: cors })
    if (url.pathname.startsWith('/auth/v1/user')) return await fulfill(200, fakeUser)
    if (url.pathname.startsWith('/rest/v1/rpc/')) return await fulfill(200, [])
    if (url.pathname.startsWith('/functions/v1/')) return await fulfill(200, {})
    if (url.pathname.startsWith('/rest/v1/')) {
      const table = url.pathname.split('/')[3]
      const wantsObject = (request.headers.Accept ?? request.headers.accept ?? '').includes('vnd.pgrst.object')
      let rows = dataMode === 'filled' ? SAMPLE[table] ?? [] : table === 'profiles' ? SAMPLE.profiles : []
      if (table === 'profiles') rows = SAMPLE.profiles
      const list = Array.isArray(rows) ? rows : [rows]
      const range = { name: 'content-range', value: `0-${Math.max(list.length - 1, 0)}/${list.length}` }
      if (request.method === 'HEAD') return await send('Fetch.fulfillRequest', { requestId, responseCode: 200, responseHeaders: [...cors, range] })
      if (wantsObject) return list.length ? await fulfill(200, list[0]) : await fulfill(406, { message: 'no rows' })
      return await fulfill(200, list, [range])
    }
    await send('Fetch.continueRequest', { requestId })
  } catch (error) {
    consoleErrors.push('harness ' + error.message)
  }
})

await send('Page.enable')
await send('Runtime.enable')
await send('Log.enable')
await send('Fetch.enable', { patterns: [{ urlPattern: `${SUPA}/*` }] })
await send('Emulation.setDeviceMetricsOverride', { width: Number(width), height: Number(height), deviceScaleFactor: 1, mobile: mobile === 'yes' })
if (mobile === 'yes') await send('Emulation.setUserAgentOverride', { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' })
const injected = `try{localStorage.setItem('sb-mpfzjodvooqsgldswenu-auth-token', ${JSON.stringify(JSON.stringify(session))});localStorage.setItem('assistflow_theme','${theme}');localStorage.setItem('assistflow_lang','fr');}catch(e){}`
const injectedNoSession = `try{localStorage.setItem('assistflow_theme','${theme}');localStorage.setItem('assistflow_lang','fr');}catch(e){}`
await send('Page.addScriptToEvaluateOnNewDocument', { source: process.env.NOSESSION ? injectedNoSession : injected })
await send('Page.navigate', { url: `http://localhost:5173${route}` })
// attend que l'application ait réellement affiché du contenu (la 1re compilation à la demande de Vite peut être lente)
for (let i = 0; i < 80; i++) {
  const r = await send('Runtime.evaluate', { expression: '(document.getElementById("root")||{innerText:""}).innerText.length', returnByValue: true })
  if (r.result.value > 40) break
  await sleep(500)
}
await sleep(Math.max(1200, Number(waitMs) - 3000))
if (route === '/') await sleep(7000) // voyage de la caméra de l'accueil
if (process.env.CLICK) {
  await send('Runtime.evaluate', { expression: `document.querySelector(${JSON.stringify(process.env.CLICK)})?.click()` })
  await sleep(900)
}
const metrics = await send('Runtime.evaluate', {
  expression: `JSON.stringify({url: location.pathname + location.search, ready: document.readyState, rootLen: (document.getElementById("root")||{innerHTML:""}).innerHTML.length, scripts: document.scripts.length, title: document.title, theme: document.documentElement.dataset.theme, scrollW: document.documentElement.scrollWidth, clientW: document.documentElement.clientWidth, bodyText: document.body.innerText.slice(0, 160).replace(/\\n+/g,' | ')})`,
  returnByValue: true,
})
if (process.env.EVAL) {
  const r = await send('Runtime.evaluate', { expression: process.env.EVAL, returnByValue: true })
  console.log('EVAL ->', JSON.stringify(r.result.value))
}
const shot = await send('Page.captureScreenshot', { format: 'png' })
fs.writeFileSync(out, Buffer.from(shot.data, 'base64'))
console.log(metrics.result.value)
console.log('erreurs:', consoleErrors.length ? consoleErrors.slice(0, 6) : 'aucune')
ws.close()
chrome.kill()
await sleep(300)
try {
  fs.rmSync(userDir, { recursive: true, force: true })
} catch {
  /* dossier temporaire encore verrouillé : sans importance */
}
process.exit(0)
