import { useState } from 'react'
import GlassCard from '../../components/ui/GlassCard'
import BackToLuna from '../../components/ui/BackToLuna'
import { useSupabaseTable } from '../../hooks/useSupabaseTable'

export default function Notes() {
  const { items, loading, addItem, removeItem } = useSupabaseTable('notes')
  const [content, setContent] = useState('')

  const handleAdd = async (event) => {
    event.preventDefault()
    if (!content.trim()) return
    await addItem({ content })
    setContent('')
  }

  return (
    <GlassCard className="dashboard-panel">
      <div className="dashboard-panel-title">
        <BackToLuna />
        <h2>Notes</h2>
      </div>
      <form className="inline-form" onSubmit={handleAdd}>
        <input value={content} onChange={(e) => setContent(e.target.value)} placeholder="Nouvelle note…" />
        <button type="submit">Ajouter</button>
      </form>
      {loading ? (
        <p>Chargement…</p>
      ) : (
        <ul className="item-list">
          {items.map((note) => (
            <li key={note.id}>
              <span>{note.content}</span>
              <button onClick={() => removeItem(note.id)}>✕</button>
            </li>
          ))}
        </ul>
      )}
    </GlassCard>
  )
}
