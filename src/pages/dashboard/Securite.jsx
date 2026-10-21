import { Link } from 'react-router-dom'
import { useLanguage } from '../../i18n/LanguageContext'
import BassilReport from '../../components/ui/BassilReport'
import Icon from '../../components/ui/Icon'

// Page « Sécurité BASSIL » : ce que BASSIL fait réellement aujourd'hui (verrouillage de connexion
// après 3 échecs sur 15 minutes, journal d'événements de sécurité, rapport quotidien) et le dernier
// rapport (composant BassilReport existant, données réelles). Aucune statistique inventée.
export default function Securite() {
  const { lang } = useLanguage()
  const en = lang === 'en'

  return (
    <div className="ov">
      <section className="ov-panel">
        <header className="ov-panel-head">
          <h2>
            <Icon name="shield" size={18} />
            {en ? 'BASSIL, your security agent' : 'BASSIL, ton agent de sécurité'}
          </h2>
        </header>
        <div className="ov-bassil">
          <img src="/bassil.png" alt="BASSIL" className="ov-bassil-img" />
          <ul className="ov-checks">
            <li>
              {en
                ? 'Sign-in protection: after 3 failed attempts in 15 minutes, the account is temporarily locked.'
                : 'Protection de la connexion : après 3 échecs en 15 minutes, le compte est bloqué temporairement.'}
            </li>
            <li>{en ? 'Security events are recorded and summarised in a daily report.' : 'Les événements de sécurité sont enregistrés et résumés dans un rapport quotidien.'}</li>
            <li>{en ? 'Your data stays isolated: each account only reads its own information.' : 'Tes données restent isolées : chaque compte ne lit que ses propres informations.'}</li>
          </ul>
        </div>
        <h3 className="ov-subtitle">{en ? 'Latest report' : 'Dernier rapport'}</h3>
        <BassilReport />
        <p className="ov-list-sub">
          {en ? 'Your memory, notifications and account options are in ' : 'Ta mémoire, tes notifications et les options du compte sont dans '}
          <Link to="/dashboard/parametres">{en ? 'Settings' : 'Paramètres'}</Link>.
        </p>
      </section>
    </div>
  )
}
