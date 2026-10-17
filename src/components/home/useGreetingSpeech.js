import { useRef, useState } from "react";
import { pickLunaVoice } from "../../utils/voiceGender";
import { getGreetingKey } from "./greeting.js";

/**
 * Bandeau « LUNA parle… » et salutation vocale de l'accueil. Le déroulé (500 ms, bandeau 1,5 s,
 * voix après 1,8 s) est copié tel quel de l'ancienne App.jsx ; start() est appelé une fois, quand
 * le voyage de la caméra se termine. Les minuteries ne sont pas annulées au démontage (comme avant).
 */
export default function useGreetingSpeech(lang, t) {
  const [notif, setNotif] = useState(false);
  const [speaking, setSpeaking] = useState(false);

  // Miroirs toujours à jour de lang/t, pour que le setTimeout de la salutation vocale
  // (déclenché ~2,3s après le montage) n'utilise jamais une closure obsolète — notamment lors
  // d'un Fast Refresh en développement.
  const langRef = useRef(lang);
  const tRef = useRef(t);
  langRef.current = lang;
  tRef.current = t;

  const start = () => {
          setTimeout(() => {
            setNotif(true);
            setTimeout(() => setNotif(false), 1500);
            setTimeout(() => {
              const speechText = tRef.current("home_greeting_speech").replace("{greeting}", tRef.current(getGreetingKey()));
              const u = new SpeechSynthesisUtterance(speechText);
              const langPrefix = langRef.current === "en" ? "en" : "fr";
              u.lang = langRef.current === "en" ? "en-US" : "fr-FR"; u.rate = 0.85; u.pitch = 1.1;
              // LUNA ne doit JAMAIS parler avec une voix masculine, y compris sur cette toute
              // première salutation — voir src/utils/voiceGender.js.
              const voice = pickLunaVoice(langPrefix, localStorage.getItem("assistflow_voice_name"));
              if (voice) u.voice = voice;
              u.onstart = () => setSpeaking(true);
              u.onend = () => setSpeaking(false);
              u.onerror = () => setSpeaking(false);
              window.speechSynthesis.speak(u);
            }, 1800);
          }, 500);
  };

  return { notif, speaking, start };
}
