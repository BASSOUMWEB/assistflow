// Clé de traduction de la salutation selon l'heure (copiée telle quelle de l'ancienne App.jsx).
export function getGreetingKey() {
  const h = new Date().getHours();
  if (h >= 5 && h < 12) return "greeting_morning";
  if (h >= 12 && h < 18) return "greeting_afternoon";
  return "greeting_evening";
}
