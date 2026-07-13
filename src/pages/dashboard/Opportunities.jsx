import { useState } from 'react'
import GlassCard from '../../components/ui/GlassCard'
import BackToLuna from '../../components/ui/BackToLuna'
import { useSupabaseTable } from '../../hooks/useSupabaseTable'

export default function Opportunities() {
  const { items, loading, addItem, updateItem, removeItem } = useSupabaseTable('luna_opportunities')
  const [title, setTitle] = useState('')
  const [source, setSource] = useState('')
  const [description, setDescription] = useState('')

  const handleAdd = async (event) => {
    event.preventDefault()
    if (!title.trim()) return
    await addItem({ title, source, description, status: 'nouvelle' })
    setTitle('')
    setSource('')
    setDescription('')
  }

  return (
    <GlassCard className="dashboard-panel">
      <div className="dashboard-panel-title">
        <BackToLuna />
        <h2>Opportunités</h2>
      </div>
      <form className="inline-form" onSubmit={handleAdd}>
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Titre de l'opportunité" />
        <input value={source} onChange={(e) => setSource(e.target.value)} placeholder="Source (ex: Instagram)" />
        <input
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Description (optionnel)"
        />
        <button type="submit">Ajouter</button>
      </form>
      {loading ? (
        <p>Chargement…</p>
      ) : (
        <ul className="item-list">
          {items.map((opportunity) => (
            <li key={opportunity.id} className={opportunity.seen === false ? 'unseen' : ''}>
              <span>
                {opportunity.source === 'LUNA' && <span title="Détectée par LUNA">💡 </span>}
                <strong>{opportunity.title}</strong>{' '}
                {opportunity.source && opportunity.source !== 'LUNA' ? `· ${opportunity.source}` : ''}
                {opportunity.description ? <em> — {opportunity.description}</em> : null}
              </span>
              {opportunity.seen === false && (
                <button
                  type="button"
                  onClick={async () => {
                    await updateItem(opportunity.id, { seen: true })
                    window.dispatchEvent(new Event('luna-opportunities-updated'))
                  }}
                >
                  Marqué comme lu
                </button>
              )}
              <select
                value={opportunity.status}
                onChange={(e) => updateItem(opportunity.id, { status: e.target.value })}
              >
                <option value="nouvelle">Nouvelle</option>
                <option value="en cours">En cours</option>
                <option value="conclue">Conclue</option>
              </select>
              <button onClick={() => removeItem(opportunity.id)}>✕</button>
            </li>
          ))}
        </ul>
      )}
    </GlassCard>
  )
}
