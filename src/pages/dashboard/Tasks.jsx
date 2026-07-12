import { useState } from 'react'
import GlassCard from '../../components/ui/GlassCard'
import BackToLuna from '../../components/ui/BackToLuna'
import { useSupabaseTable } from '../../hooks/useSupabaseTable'
import { useLunaVoice } from '../../hooks/useLunaVoice'

const CONGRATS = [
  'Bravo, une tâche de plus accomplie !',
  'Bien joué, continuez comme ça.',
  "Une de plus ! Je suis fière de vous.",
]

export default function Tasks() {
  const { items, loading, addItem, updateItem, removeItem } = useSupabaseTable('luna_tasks')
  const { speak } = useLunaVoice()
  const [title, setTitle] = useState('')
  const [priority, setPriority] = useState('normale')
  const [limitMessage, setLimitMessage] = useState(null)

  const handleAdd = async (event) => {
    event.preventDefault()
    if (!title.trim()) return
    const { error } = await addItem({ title, status: 'a_faire', priority })
    if (error?.message?.includes('DAILY_LIMIT_REACHED')) {
      const message =
        "J'ai atteint votre limite de tâches pour aujourd'hui sur ce plan. Passez au plan Pro pour des tâches illimitées."
      setLimitMessage(message)
      speak(message)
      return
    }
    setLimitMessage(null)
    setTitle('')
    setPriority('normale')
  }

  const handleToggle = (task) => {
    const nowDone = task.status !== 'terminee'
    updateItem(task.id, { status: nowDone ? 'terminee' : 'a_faire' })
    if (nowDone) speak(CONGRATS[Math.floor(Math.random() * CONGRATS.length)])
  }

  return (
    <GlassCard className="dashboard-panel">
      <div className="dashboard-panel-title">
        <BackToLuna />
        <h2>Tâches</h2>
      </div>
      <form className="inline-form" onSubmit={handleAdd}>
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Nouvelle tâche…" />
        <select value={priority} onChange={(e) => setPriority(e.target.value)}>
          <option value="basse">Priorité basse</option>
          <option value="normale">Priorité normale</option>
          <option value="haute">Priorité haute</option>
        </select>
        <button type="submit">Ajouter</button>
      </form>
      {limitMessage && <p className="security-alert warning">🌙 {limitMessage}</p>}
      {loading ? (
        <p>Chargement…</p>
      ) : (
        <ul className="item-list">
          {items.map((task) => (
            <li key={task.id} className={task.status === 'terminee' ? 'done' : ''}>
              <label>
                <input type="checkbox" checked={task.status === 'terminee'} onChange={() => handleToggle(task)} />
                {task.title}
              </label>
              <span className={`priority-tag priority-${task.priority}`}>{task.priority}</span>
              <button onClick={() => removeItem(task.id)}>✕</button>
            </li>
          ))}
        </ul>
      )}
    </GlassCard>
  )
}
