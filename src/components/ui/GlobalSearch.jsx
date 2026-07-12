import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'

export default function GlobalSearch({ open, onClose }) {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])

  useEffect(() => {
    if (!open) {
      setQuery('')
      setResults([])
    }
  }, [open])

  useEffect(() => {
    if (!query.trim() || query.trim().length < 2) {
      setResults([])
      return
    }
    const like = `%${query.trim()}%`
    const timer = setTimeout(async () => {
      const [tasks, contacts, conversations, notes] = await Promise.all([
        supabase.from('luna_tasks').select('id, title').ilike('title', like).limit(5),
        supabase.from('luna_contacts').select('id, name').ilike('name', like).limit(5),
        supabase.from('luna_conversations').select('id, message').ilike('message', like).limit(5),
        supabase.from('notes').select('id, content').ilike('content', like).limit(5),
      ])
      setResults([
        ...(tasks.data ?? []).map((r) => ({ type: 'Tâche', label: r.title, to: '/dashboard/taches' })),
        ...(contacts.data ?? []).map((r) => ({ type: 'Contact', label: r.name, to: '/dashboard' })),
        ...(conversations.data ?? []).map((r) => ({
          type: 'Conversation',
          label: r.message,
          to: '/dashboard',
        })),
        ...(notes.data ?? []).map((r) => ({ type: 'Note', label: r.content, to: '/dashboard/notes' })),
      ])
    }, 250)
    return () => clearTimeout(timer)
  }, [query])

  if (!open) return null

  return (
    <div className="global-search-overlay" onClick={onClose}>
      <div className="global-search-modal glass" onClick={(e) => e.stopPropagation()}>
        <input
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Rechercher dans emails, tâches, conversations, contacts…"
        />
        <ul className="global-search-results">
          {results.map((result, i) => (
            <li
              key={i}
              onClick={() => {
                navigate(result.to)
                onClose()
              }}
            >
              <span className="global-search-type">{result.type}</span>
              <span>{result.label}</span>
            </li>
          ))}
          {query.trim().length >= 2 && results.length === 0 && <li className="no-results">Aucun résultat.</li>}
        </ul>
        <p className="global-search-hint">Échap pour fermer</p>
      </div>
    </div>
  )
}
