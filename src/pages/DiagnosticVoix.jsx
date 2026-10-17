import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { LANGUAGES, LEVELS, hasSpeechVoice } from '../i18n/languages'
import { useSEO } from '../hooks/useSEO'
import './DiagnosticVoix.css'

const SpeechRecognitionApi =
  typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : undefined

const TEST_TIMEOUT_MS = 8000

// Résultat d'un test de reconnaissance, par langue. On ne peut JAMAIS déduire le support d'une
// langue sans essayer : l'API n'expose aucune liste. "Oui" veut dire qu'un texte a réellement été
// reconnu pendant le test ; "Démarre" veut dire que le moteur a accepté la langue mais n'a rien
// entendu (micro silencieux, ou pas de parole) — ce n'est pas une preuve de qualité.
function describeError(code) {
  switch (code) {
    case 'language-not-supported':
      return { status: 'non', text: 'Non — langue refusée par le navigateur' }
    case 'not-allowed':
    case 'service-not-allowed':
      return { status: 'erreur', text: 'Micro refusé ou service bloqué' }
    case 'no-speech':
      return { status: 'partiel', text: 'Démarre, mais aucune parole entendue' }
    case 'audio-capture':
      return { status: 'erreur', text: 'Aucun micro détecté' }
    case 'network':
      return { status: 'erreur', text: 'Erreur réseau (le service vocal est en ligne)' }
    default:
      return { status: 'erreur', text: `Erreur : ${code}` }
  }
}

export default function DiagnosticVoix() {
  useSEO({
    title: 'Diagnostic des voix',
    description: 'Teste les voix et la reconnaissance vocale disponibles sur cet appareil.',
    path: '/diagnostic-voix',
  })

  const [voices, setVoices] = useState([])
  const [results, setResults] = useState({}) // code -> { status, text }
  const [running, setRunning] = useState(null) // code en cours de test
  const [copied, setCopied] = useState(false)
  const recognitionRef = useRef(null)
  const timeoutRef = useRef(null)

  const synthesisSupported = typeof window !== 'undefined' && Boolean(window.speechSynthesis)

  // Les voix se chargent de façon asynchrone sur la plupart des navigateurs : on lit la liste au
  // montage, puis à chaque 'voiceschanged'.
  useEffect(() => {
    if (!synthesisSupported) return undefined
    const load = () => setVoices(window.speechSynthesis.getVoices())
    load()
    window.speechSynthesis.addEventListener('voiceschanged', load)
    return () => window.speechSynthesis.removeEventListener('voiceschanged', load)
  }, [synthesisSupported])

  const stopCurrent = useCallback(() => {
    clearTimeout(timeoutRef.current)
    const recognition = recognitionRef.current
    recognitionRef.current = null
    if (recognition) {
      recognition.onresult = null
      recognition.onerror = null
      recognition.onend = null
      try {
        recognition.abort()
      } catch {
        // déjà arrêtée
      }
    }
  }, [])

  // Aucune fuite : le micro est coupé si on quitte la page en plein test.
  useEffect(() => stopCurrent, [stopCurrent])

  const testRecognition = (language) => {
    if (!SpeechRecognitionApi || running) return
    stopCurrent()
    setRunning(language.code)
    setResults((prev) => ({ ...prev, [language.code]: { status: 'cours', text: 'Parle maintenant…' } }))

    const recognition = new SpeechRecognitionApi()
    recognitionRef.current = recognition
    recognition.lang = language.bcp47
    recognition.interimResults = false
    recognition.maxAlternatives = 1
    let finished = false

    const finish = (result) => {
      if (finished) return
      finished = true
      stopCurrent()
      setRunning(null)
      setResults((prev) => ({ ...prev, [language.code]: result }))
    }

    recognition.onresult = (event) => {
      const heard = event.results?.[0]?.[0]?.transcript?.trim()
      finish(
        heard
          ? { status: 'oui', text: `Oui — reconnu : « ${heard} »` }
          : { status: 'partiel', text: 'Démarre, mais texte vide' }
      )
    }
    recognition.onerror = (event) => finish(describeError(event.error))
    recognition.onend = () => finish({ status: 'partiel', text: 'Démarre, mais rien reconnu' })

    timeoutRef.current = setTimeout(() => finish({ status: 'partiel', text: 'Démarre, mais rien reconnu (délai écoulé)' }), TEST_TIMEOUT_MS)

    try {
      recognition.start()
    } catch (error) {
      finish({ status: 'erreur', text: `Impossible de démarrer : ${error.message}` })
    }
  }

  const rows = LANGUAGES.map((language) => ({
    ...language,
    voiceFound: synthesisSupported && hasSpeechVoice(language.code),
    result: results[language.code],
  }))

  const report = () =>
    [
      `Diagnostic voix — ${navigator.userAgent}`,
      `Synthèse vocale : ${synthesisSupported ? `oui (${voices.length} voix)` : 'non'}`,
      `Reconnaissance vocale : ${SpeechRecognitionApi ? 'API présente' : 'non'}`,
      '',
      ...rows.map(
        (r) =>
          `${r.name} (${r.bcp47}) | voix : ${r.voiceFound ? 'oui' : 'non'} | reconnaissance : ${r.result?.text ?? 'non testé'}`
      ),
    ].join('\n')

  const copyReport = async () => {
    try {
      await navigator.clipboard.writeText(report())
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // presse-papiers refusé : le tableau reste lisible à l'écran
    }
  }

  return (
    <div className="diag-voice-page">
      <div className="diag-voice-card">
        <h1>Diagnostic des voix</h1>
        <p className="diag-voice-intro">
          Cette page teste CET appareil et CE navigateur. Les résultats changent d&apos;un appareil à l&apos;autre :
          refais le test sur ton ordinateur et sur ton téléphone. Les niveaux affichés sont des objectifs de qualité,
          pas des mesures.
        </p>

        <ul className="diag-voice-summary">
          <li>
            Synthèse vocale : <strong>{synthesisSupported ? `disponible (${voices.length} voix)` : 'non disponible'}</strong>
          </li>
          <li>
            Reconnaissance vocale : <strong>{SpeechRecognitionApi ? 'API présente' : 'non disponible'}</strong>
            {!SpeechRecognitionApi && ' (Firefox ne la fournit pas ; utilise Chrome, Edge ou Safari)'}
          </li>
        </ul>

        <div className="diag-voice-table-wrap">
          <table className="diag-voice-table">
            <thead>
              <tr>
                <th>Langue</th>
                <th>Niveau visé</th>
                <th>Voix trouvée</th>
                <th>Reconnaissance</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.code}>
                  <td>
                    <span dir={row.dir}>{row.nativeName}</span>
                    <small> {row.name} · {row.bcp47}</small>
                  </td>
                  <td>{LEVELS[row.level].label}</td>
                  <td className={row.voiceFound ? 'diag-yes' : 'diag-no'}>{row.voiceFound ? 'Oui' : 'Non'}</td>
                  <td>
                    <span className={`diag-result diag-${row.result?.status ?? 'none'}`}>
                      {row.result?.text ?? 'Non testé'}
                    </span>
                    {SpeechRecognitionApi && (
                      <button
                        type="button"
                        className="diag-test-button"
                        onClick={() => testRecognition(row)}
                        disabled={Boolean(running)}
                      >
                        {running === row.code ? '…' : 'Tester'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {voices.length > 0 && (
          <details className="diag-voice-list">
            <summary>Toutes les voix de synthèse de cet appareil ({voices.length})</summary>
            <ul>
              {voices.map((voice) => (
                <li key={`${voice.name}-${voice.lang}`}>
                  {voice.name} — {voice.lang} {voice.localService ? '(locale)' : '(en ligne)'}
                </li>
              ))}
            </ul>
          </details>
        )}

        <div className="diag-voice-actions">
          <button type="button" onClick={copyReport}>
            {copied ? 'Copié ✓' : 'Copier le rapport'}
          </button>
          <Link to="/luna">Retour à LUNA</Link>
        </div>
      </div>
    </div>
  )
}
