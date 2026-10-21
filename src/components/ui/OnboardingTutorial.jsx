import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { useAuthStore } from '../../store/authStore'
import { useLunaVoice } from '../../hooks/useLunaVoice'
import GlassCard from './GlassCard'
import MagneticButton from './MagneticButton'
import LunaAvatar from './LunaAvatar'

function steps(firstName) {
  return [
    {
      title: 'Bonjour !',
      text: `Bonjour ${firstName}, je suis LUNA, votre assistante intelligente. Je suis ravie de faire votre connaissance.`,
    },
    {
      title: 'Ce que je retiens de vous',
      text: "Je me souviens de votre prénom, de vos préférences et de vos habitudes, pour vous accompagner un peu mieux chaque jour.",
    },
    {
      title: 'Ce que je peux faire',
      text: "Je peux gérer vos tâches, vos rendez-vous, vos emails et détecter des opportunités pour vous. Il vous suffit de me le demander.",
    },
    {
      title: 'Parlez-moi',
      text: "Vous pouvez m'écrire ou me parler directement grâce au micro, en bas à droite de votre tableau de bord.",
    },
    {
      title: 'BASSIL veille sur vous',
      text: "BASSIL, notre agent de sécurité, surveille votre compte 24 heures sur 24. Vous êtes entre de bonnes mains. À très vite !",
    },
  ]
}

export default function OnboardingTutorial({ onComplete }) {
  const profile = useAuthStore((s) => s.profile)
  const session = useAuthStore((s) => s.session)
  const { speak } = useLunaVoice()
  const [step, setStep] = useState(0)
  const stepList = steps(profile?.first_name ?? '')

  useEffect(() => {
    const timer = setTimeout(() => speak(stepList[step].text), 300)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step])

  const finish = async () => {
    if (session?.user?.id) {
      await supabase.from('profiles').update({ onboarding_completed: true }).eq('id', session.user.id)
    }
    onComplete()
  }

  const isLast = step === stepList.length - 1

  return (
    <div className="onboarding-overlay">
      <GlassCard className="onboarding-modal">
        <LunaAvatar alt="LUNA" className="onboarding-avatar" />
        <h2>{stepList[step].title}</h2>
        <p>{stepList[step].text}</p>
        <div className="onboarding-dots">
          {stepList.map((_, i) => (
            <span key={i} className={i === step ? 'dot active' : 'dot'} />
          ))}
        </div>
        <div className="onboarding-actions">
          {!isLast ? (
            <MagneticButton className="btn-primary" onClick={() => setStep((s) => s + 1)}>
              SUIVANT
            </MagneticButton>
          ) : (
            <MagneticButton className="btn-primary" onClick={finish}>
              COMMENCER
            </MagneticButton>
          )}
          {!isLast && (
            <button type="button" className="onboarding-skip" onClick={finish}>
              Passer
            </button>
          )}
        </div>
      </GlassCard>
    </div>
  )
}
