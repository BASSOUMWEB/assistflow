import { useEffect, useRef, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { useLanguage } from '../../i18n/LanguageContext'

const WELCOME = {
  fr: 'BASSIL, sécurité ASSISTFLOW. Comment puis-je vous guider ?',
  en: 'BASSIL, ASSISTFLOW security. How can I guide you?',
}

const FALLBACK = {
  fr: "Désolé, je n'ai pas pu répondre. Réessayez dans un instant.",
  en: 'Sorry, I could not answer. Please try again shortly.',
}

// Guide flottant présent sur tout le site (sauf /luna, où LUNA occupe déjà ce rôle). Utilise
// luna-chat avec persona="bassil" — même infrastructure, personnalité différente, aucune
// mémoire ni outil, pour rester un simple guide léger et rapide.
export default function BassilGuide() {
  const { lang } = useLanguage()
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState([{ role: 'assistant', content: WELCOME[lang] }])
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const endRef = useRef(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, open])

  const handleImgError = (event) => {
    event.currentTarget.style.display = 'none'
  }

  const send = async (event) => {
    event.preventDefault()
    const content = input.trim()
    if (!content || sending) return
    const nextMessages = [...messages, { role: 'user', content }]
    setMessages(nextMessages)
    setInput('')
    setSending(true)
    try {
      const requestBody = { messages: nextMessages, language: lang, persona: 'bassil' }
      console.log('TRACE-1:', JSON.stringify(requestBody))
      const { data, error } = await supabase.functions.invoke('luna-chat', { body: requestBody })
      if (error) throw error
      console.log('BASSIL — réponse reçue :', JSON.stringify(data))
      setMessages([...nextMessages, { role: 'assistant', content: data.reply }])
    } catch {
      setMessages([...nextMessages, { role: 'assistant', content: FALLBACK[lang] }])
    } finally {
      setSending(false)
    }
  }

  return (
    <>
      <button
        type="button"
        className="bassil-guide-fab"
        onClick={() => setOpen((v) => !v)}
        aria-label="BASSIL"
        title={lang === 'en' ? 'BASSIL — Help & Security' : 'BASSIL — Aide & Sécurité'}
      >
        <img src="/bassil.png" alt="" onError={handleImgError} />
      </button>
      {open && (
        <div className="bassil-guide-panel">
          <div className="bassil-guide-header">
            <img src="/bassil.png" alt="" onError={handleImgError} />
            <span>BASSIL</span>
            <button
              type="button"
              className="bassil-guide-close"
              onClick={() => setOpen(false)}
              aria-label={lang === 'en' ? 'Close' : 'Fermer'}
            >
              ✕
            </button>
          </div>
          <div className="bassil-guide-messages">
            {messages.map((message, i) => (
              <div key={i} className={`bassil-guide-message ${message.role}`}>
                {message.content}
              </div>
            ))}
            {sending && <div className="bassil-guide-message assistant bassil-guide-typing">…</div>}
            <div ref={endRef} />
          </div>
          <form className="bassil-guide-input" onSubmit={send}>
            <input
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder={lang === 'en' ? 'Ask BASSIL...' : 'Demandez à BASSIL...'}
            />
            <button type="submit" disabled={sending} aria-label={lang === 'en' ? 'Send' : 'Envoyer'}>
              ➤
            </button>
          </form>
        </div>
      )}
    </>
  )
}
