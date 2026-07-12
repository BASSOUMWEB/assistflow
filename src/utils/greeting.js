export function timeGreeting() {
  const hour = new Date().getHours()
  if (hour < 12) return 'Bonjour'
  if (hour < 18) return 'Bon après-midi'
  return 'Bonsoir'
}

// Jamais de virgule orpheline si le prénom n'est pas (encore) chargé : "Bon après-midi Hawa,
// quel est..." si connu, "Bon après-midi ! Quel est..." sinon.
export function dashboardGreeting(firstName) {
  return firstName
    ? `${timeGreeting()} ${firstName}, quel est le programme aujourd’hui ?`
    : `${timeGreeting()} ! Quel est le programme aujourd’hui ?`
}
