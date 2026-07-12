// Fournisseur Gemini — réservé à terme aux requêtes "recherche web" (via le grounding Google
// Search de Gemini, à activer plus tard) quand GEMINI_API_KEY est configurée. Pour l'instant,
// c'est un simple appel texte sans grounding — la recherche web réelle de LUNA continue de
// passer par l'outil DuckDuckGo d'Anthropic (voir ../router.ts).
// Secret : supabase secrets set GEMINI_API_KEY=...

const GEMINI_API_KEY = Deno.env.get('GEMINI_API_KEY')
const MODEL = 'gemini-2.0-flash'

export function isGeminiAvailable(): boolean {
  return Boolean(GEMINI_API_KEY)
}

export async function callGemini(messages: Array<{ role: string; content: string }>, system: string): Promise<string> {
  const contents = messages.map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.content }],
  }))

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${GEMINI_API_KEY}`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: system }] },
        contents,
      }),
    }
  )
  if (!response.ok) {
    throw new Error(await response.text())
  }
  const data = await response.json()
  return data.candidates?.[0]?.content?.parts?.[0]?.text ?? ''
}
