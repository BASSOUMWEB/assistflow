import { useState } from 'react'
import GlassCard from '../../components/ui/GlassCard'
import BackToLuna from '../../components/ui/BackToLuna'
import { useSupabaseTable } from '../../hooks/useSupabaseTable'

export default function Appointments() {
  const { items, loading, addItem, removeItem } = useSupabaseTable('appointments', {
    orderBy: 'starts_at',
    ascending: true,
  })
  const [title, setTitle] = useState('')
  const [startsAt, setStartsAt] = useState('')
  const [location, setLocation] = useState('')

  const handleAdd = async (event) => {
    event.preventDefault()
    if (!title.trim() || !startsAt) return
    await addItem({ title, starts_at: startsAt, location })
    setTitle('')
    setStartsAt('')
    setLocation('')
  }

  return (
    <GlassCard className="dashboard-panel">
      <div className="dashboard-panel-title">
        <BackToLuna />
        <h2>Rendez-vous</h2>
      </div>
      <form className="inline-form appointment-form" onSubmit={handleAdd}>
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Titre" />
        <input type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
        <input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Lieu (optionnel)" />
        <button type="submit">Ajouter</button>
      </form>
      {loading ? (
        <p>Chargement…</p>
      ) : (
        <ul className="item-list">
          {items.map((appointment) => (
            <li key={appointment.id}>
              <span>
                <strong>{appointment.title}</strong> —{' '}
                {new Date(appointment.starts_at).toLocaleString('fr-FR')}
                {appointment.location ? ` · ${appointment.location}` : ''}
              </span>
              <button onClick={() => removeItem(appointment.id)}>✕</button>
            </li>
          ))}
        </ul>
      )}
    </GlassCard>
  )
}
