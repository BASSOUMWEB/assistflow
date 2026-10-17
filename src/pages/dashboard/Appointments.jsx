import { useState } from 'react'
import GlassCard from '../../components/ui/GlassCard'
import BackToLuna from '../../components/ui/BackToLuna'
import { useSupabaseTable } from '../../hooks/useSupabaseTable'
import { useLunaVoice } from '../../hooks/useLunaVoice'

const STATUS_LABELS = { confirme: 'Confirmé', en_attente: 'En attente', annule: 'Annulé' }

export default function Appointments() {
  const { items, loading, addItem, updateItem, removeItem } = useSupabaseTable('appointments', {
    orderBy: 'starts_at',
    ascending: true,
  })
  const { speak } = useLunaVoice()
  const [title, setTitle] = useState('')
  const [startsAt, setStartsAt] = useState('')
  const [location, setLocation] = useState('')
  const [customerName, setCustomerName] = useState('')
  const [customerPhone, setCustomerPhone] = useState('')
  const [partySize, setPartySize] = useState('')
  const [notes, setNotes] = useState('')
  const [showMoreFields, setShowMoreFields] = useState(false)

  const handleAdd = async (event) => {
    event.preventDefault()
    if (!title.trim() || !startsAt) return
    await addItem({
      title,
      starts_at: startsAt,
      location: location || null,
      customer_name: customerName || null,
      customer_phone: customerPhone || null,
      party_size: partySize ? Number(partySize) : null,
      notes: notes || null,
    })
    // Confirmation vocale même quand le rendez-vous est ajouté depuis ce formulaire manuel — via
    // LUNA en conversation, la confirmation existe déjà naturellement (toute sa réponse est déjà
    // lue à voix haute) ; ici, sans réponse de conversation, on la déclenche explicitement pour
    // que l'expérience reste cohérente des deux côtés.
    const when = new Date(startsAt).toLocaleString('fr-FR', { weekday: 'long', hour: '2-digit', minute: '2-digit' })
    speak(
      `C'est noté : ${title}, ${when}${location ? `, ${location}` : ''}` +
        `${partySize ? `, pour ${partySize} personnes` : ''}.`
    )
    setTitle('')
    setStartsAt('')
    setLocation('')
    setCustomerName('')
    setCustomerPhone('')
    setPartySize('')
    setNotes('')
    setShowMoreFields(false)
  }

  const toggleStatus = (appointment) => {
    updateItem(appointment.id, { status: appointment.status === 'annule' ? 'confirme' : 'annule' })
  }

  return (
    <GlassCard className="dashboard-panel">
      <div className="dashboard-panel-title">
        <BackToLuna />
        <h2>Rendez-vous</h2>
      </div>
      <p className="dashboard-note">
        Créez vos rendez-vous ici ou demandez à LUNA en conversation — elle peut aussi vous les rappeler et les
        annuler. Utile pour un usage pro : réservations avec nom, téléphone et nombre de personnes.
      </p>
      <form className="inline-form appointment-form" onSubmit={handleAdd}>
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Titre" />
        <input type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
        <input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Lieu (optionnel)" />
        <button type="submit">Ajouter</button>
      </form>
      <button type="button" className="appointment-more-toggle" onClick={() => setShowMoreFields((v) => !v)}>
        {showMoreFields ? '− Moins de détails' : '+ Client, personnes, notes (usage pro)'}
      </button>
      {showMoreFields && (
        <div className="inline-form appointment-form">
          <input value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="Nom du client" />
          <input value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} placeholder="Téléphone" />
          <input
            type="number"
            min="1"
            value={partySize}
            onChange={(e) => setPartySize(e.target.value)}
            placeholder="Nb. personnes"
          />
          <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Notes" />
        </div>
      )}
      {loading ? (
        <p>Chargement…</p>
      ) : items.length === 0 ? (
        <p className="dashboard-note">Aucun rendez-vous pour le moment.</p>
      ) : (
        <ul className="item-list">
          {items.map((appointment) => (
            <li key={appointment.id} className={appointment.status === 'annule' ? 'done' : ''}>
              <span>
                <strong>{appointment.title}</strong> —{' '}
                {new Date(appointment.starts_at).toLocaleString('fr-FR')}
                {appointment.location ? ` · ${appointment.location}` : ''}
                {appointment.party_size ? ` · ${appointment.party_size} pers.` : ''}
                {appointment.customer_name ? ` · ${appointment.customer_name}` : ''}
                {appointment.customer_phone ? ` (${appointment.customer_phone})` : ''}
                {appointment.notes ? ` · ${appointment.notes}` : ''}
                {' · '}
                <span className={`appointment-status appointment-status-${appointment.status}`}>
                  {STATUS_LABELS[appointment.status] ?? appointment.status}
                </span>
              </span>
              <span className="danger-confirm-actions">
                <button type="button" onClick={() => toggleStatus(appointment)}>
                  {appointment.status === 'annule' ? 'Réactiver' : 'Annuler'}
                </button>
                <button onClick={() => removeItem(appointment.id)}>✕</button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </GlassCard>
  )
}
