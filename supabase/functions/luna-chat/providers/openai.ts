// Fournisseur OpenAI — réservé aux réponses "créativité et contenu" (écriture, brainstorming)
// quand OPENAI_API_KEY est configurée. Pas de tool-use ici : la mémoire/tâches/contacts
// restent gérées par Anthropic (voir ../router.ts pour la logique de choix et le repli).
// Secret : supabase secrets set OPENAI_API_KEY=sk-...

const OPENAI_API_KEY = Deno.env.get('OPENAI_API_KEY')
const MODEL = 'gpt-4o'

export function isOpenAIAvailable(): boolean {
  return Boolean(OPENAI_API_KEY)
}

export async function callOpenAI(messages: Array<{ role: string; content: string }>, system: string): Promise<string> {
  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
      model: MODEL,
      messages: [{ role: 'system', content: system }, ...messages],
    }),
  })
  if (!response.ok) {
    throw new Error(await response.text())
  }
  const data = await response.json()
  return data.choices?.[0]?.message?.content ?? ''
}
