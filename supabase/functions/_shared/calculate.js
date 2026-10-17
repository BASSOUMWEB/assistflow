// Outil de calcul fiable pour LUNA — AUCUN eval(), AUCUNE dépendance.
//
// Pourquoi ce choix plutôt qu'une bibliothèque : un analyseur syntaxique de ~150 lignes qu'on lit
// en entier est plus sûr qu'une dépendance à auditer, et il comprend directement les écritures
// FCFA ("1 250 000 FCFA", "1.250.000", "2 500,50"). Il tourne tel quel dans Deno (Supabase Edge
// Functions) et dans Node (tests : tests/calculate.test.mjs). Fichier seulement : pas encore branché
// à luna-chat (voir docs/luna-chat-proposition.md).
//
// Contrat : calculate(input) ne lève JAMAIS d'exception. Elle renvoie
//   { ok: true, operation, result, formatted, details? }  ou  { ok: false, error: CODE, message }.

const MAX_EXPRESSION_LENGTH = 300
const MAX_DEPTH = 40

export const ERROR = {
  DIVISION_BY_ZERO: 'DIVISION_BY_ZERO',
  INVALID_EXPRESSION: 'INVALID_EXPRESSION',
  INVALID_INPUT: 'INVALID_INPUT',
  AMBIGUOUS_NUMBER: 'AMBIGUOUS_NUMBER',
  NOT_FINITE: 'NOT_FINITE',
  UNSUPPORTED: 'UNSUPPORTED',
}

class CalcError extends Error {
  constructor(code, message) {
    super(message)
    this.code = code
  }
}

// Parité fixe officielle du franc CFA (XOF et XAF) avec l'euro : 1 EUR = 655,957 FCFA. C'est la
// seule conversion de devise qui soit un fait stable ; toute autre devise exige un taux fourni.
export const EUR_TO_FCFA = 655.957

// ---------- Utilitaires numériques ----------

/** Supprime le bruit binaire des flottants (0.1 + 0.2 → 0.3) sans changer la valeur réelle. */
function clean(value) {
  if (!Number.isFinite(value)) throw new CalcError(ERROR.NOT_FINITE, 'Le résultat est trop grand ou indéfini.')
  return Number(value.toPrecision(15))
}

function toNumber(value, name) {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new CalcError(ERROR.INVALID_INPUT, `${name} n'est pas un nombre valide.`)
    return value
  }
  if (typeof value === 'string' && value.trim() !== '') return parseLocalizedNumber(value, name)
  throw new CalcError(ERROR.INVALID_INPUT, `${name} est manquant ou invalide.`)
}

/**
 * Lit un nombre écrit à la française/africaine : espaces (normaux, insécables, fines) ou apostrophe
 * comme séparateurs de milliers, virgule OU point décimal, suffixe monétaire ignoré.
 * "1 250 000 FCFA" → 1250000 ; "2 500,50" → 2500.5 ; "1.250.000" → 1250000 ; "1,5" → 1.5 ;
 * AMBIGUÏTÉ — "1.500" ou "1,500" (un seul séparateur suivi d'exactement 3 chiffres) peut être 1,5 ou 1 500 :
 * on REFUSE (AMBIGUOUS_NUMBER) plutôt que de deviner, car une erreur ×1000 sur un montant est inacceptable.
 * "0.125" (partie entière 0) et "2.50" (≠ 3 chiffres) restent des décimaux clairs.
 */
export function parseLocalizedNumber(text, name = 'nombre') {
  const stripped = String(text)
    .replace(/(f\s?cfa|cfa|xof|xaf|eur(?:os?)?|€|f\b)/gi, '')
    .trim()
  const match = /^(-)?(\d[\d   '.,]*)$/.exec(stripped)
  if (!match) throw new CalcError(ERROR.INVALID_INPUT, `${name} n'est pas un nombre valide : « ${text} ».`)
  const sign = match[1] ? -1 : 1
  const value = normalizeDigits(match[2].trim())
  if (value === null) throw new CalcError(ERROR.INVALID_INPUT, `${name} n'est pas un nombre valide : « ${text} ».`)
  return sign * value
}

function normalizeDigits(raw) {
  // 1) groupes d'espaces : "1 250 000" ou "1 250 000,50"
  const grouped = /^(\d{1,3}(?:[   ']\d{3})+)([.,]\d+)?$/.exec(raw)
  if (grouped) return Number(grouped[1].replace(/[   ']/g, '') + (grouped[2] ? '.' + grouped[2].slice(1) : ''))
  if (/[   ']/.test(raw)) return null
  const hasDot = raw.includes('.')
  const hasComma = raw.includes(',')
  if (hasDot && hasComma) {
    // Les deux présents : le DERNIER séparateur est la virgule décimale, les autres sont des milliers.
    const lastSep = Math.max(raw.lastIndexOf('.'), raw.lastIndexOf(','))
    const intPart = raw.slice(0, lastSep).replace(/[.,]/g, '')
    const decPart = raw.slice(lastSep + 1)
    if (!/^\d+$/.test(intPart) || !/^\d+$/.test(decPart)) return null
    return Number(`${intPart}.${decPart}`)
  }
  const sep = hasDot ? '.' : hasComma ? ',' : null
  if (!sep) return /^\d+$/.test(raw) ? Number(raw) : null
  const parts = raw.split(sep)
  if (parts.length === 2) {
    if (parts[0] === '' || parts[1] === '') return null
    if (/^\d{3}$/.test(parts[1]) && parts[0] !== '0') {
      throw new CalcError(
        ERROR.AMBIGUOUS_NUMBER,
        `Nombre ambigu : « ${raw} » (1,5 ou 1 500 ?). Écris-le avec des espaces pour les milliers (ex. 1 500) ou avec une virgule pour les décimales (ex. 1,5).`
      )
    }
    return Number(`${parts[0]}.${parts[1]}`)
  }
  // Plusieurs fois le même séparateur : milliers ("1.250.000"), chaque groupe suivant a 3 chiffres.
  if (parts.slice(1).every((p) => /^\d{3}$/.test(p)) && /^\d{1,3}$/.test(parts[0])) return Number(parts.join(''))
  return null
}

// ---------- Expressions (analyseur récursif descendant, sans eval) ----------

const UNIT_WORDS = /^(f\s?cfa|fcfa|cfa|xof|xaf|euros?|eur|€)/i
const FUNCTIONS = {
  round: (args) => {
    const digits = args[1] ?? 0
    if (!Number.isInteger(digits) || digits < 0 || digits > 10) throw new CalcError(ERROR.INVALID_INPUT, 'round : nombre de décimales invalide.')
    const factor = 10 ** digits
    return Math.round((args[0] + Number.EPSILON * Math.sign(args[0])) * factor) / factor
  },
  abs: (args) => Math.abs(args[0]),
  sqrt: (args) => {
    if (args[0] < 0) throw new CalcError(ERROR.INVALID_INPUT, 'Racine carrée d\'un nombre négatif impossible.')
    return Math.sqrt(args[0])
  },
  min: (args) => Math.min(...args),
  max: (args) => Math.max(...args),
}

function tokenize(source) {
  const tokens = []
  let i = 0
  while (i < source.length) {
    const rest = source.slice(i)
    const ch = rest[0]
    if (/\s/.test(ch)) {
      i += 1
      continue
    }
    const unit = UNIT_WORDS.exec(rest)
    if (unit) {
      i += unit[0].length
      continue
    }
    if (/\d/.test(ch)) {
      const grouped = /^\d{1,3}(?:[   ']\d{3})+(?:[.,]\d+)?(?![\d])/.exec(rest)
      const plain = /^\d+(?:[.,]\d+)*/.exec(rest)
      const text = grouped ? grouped[0] : plain[0]
      const value = normalizeDigits(text)
      if (value === null) throw new CalcError(ERROR.INVALID_EXPRESSION, `Nombre illisible : « ${text} ».`)
      tokens.push({ type: 'num', value })
      i += text.length
      continue
    }
    if (/[a-z]/i.test(ch)) {
      const word = /^[a-z]+/i.exec(rest)[0].toLowerCase()
      if (word === 'x') {
        tokens.push({ type: 'op', value: '*' })
      } else if (FUNCTIONS[word]) {
        tokens.push({ type: 'fn', value: word })
      } else {
        throw new CalcError(ERROR.INVALID_EXPRESSION, `Mot non reconnu : « ${word} ».`)
      }
      i += word.length
      continue
    }
    if (rest.startsWith('**')) {
      tokens.push({ type: 'op', value: '^' })
      i += 2
      continue
    }
    if (ch === ';') {
      tokens.push({ type: ',', value: ';' })
      i += 1
      continue
    }
    if ('+-*/^%(),'.includes(ch)) {
      tokens.push({ type: ch === '(' || ch === ')' || ch === ',' ? ch : 'op', value: ch })
      i += 1
      continue
    }
    if (ch === '×' || ch === '·') {
      tokens.push({ type: 'op', value: '*' })
      i += 1
      continue
    }
    if (ch === '÷') {
      tokens.push({ type: 'op', value: '/' })
      i += 1
      continue
    }
    if (ch === '−' || ch === '–') {
      tokens.push({ type: 'op', value: '-' })
      i += 1
      continue
    }
    throw new CalcError(ERROR.INVALID_EXPRESSION, `Caractère non autorisé : « ${ch} ».`)
  }
  return tokens
}

function evaluateExpression(source) {
  if (typeof source !== 'string' || !source.trim()) throw new CalcError(ERROR.INVALID_EXPRESSION, 'Expression vide.')
  if (source.length > MAX_EXPRESSION_LENGTH) throw new CalcError(ERROR.INVALID_EXPRESSION, 'Expression trop longue.')
  const tokens = tokenize(source)
  let pos = 0
  const peek = () => tokens[pos]
  const take = () => tokens[pos++]
  const isOp = (t, values) => t && t.type === 'op' && values.includes(t.value)

  // Chaque valeur porte `pct` : vrai si elle vient d'un littéral "x%". Comme sur une calculette,
  // "100 + 20%" = 120 (20 % DE 100), alors que "20% * 50" = 10 (simple division par 100).
  function parseExpr(depth) {
    if (depth > MAX_DEPTH) throw new CalcError(ERROR.INVALID_EXPRESSION, 'Expression trop imbriquée.')
    let left = parseTerm(depth)
    while (isOp(peek(), ['+', '-'])) {
      const op = take().value
      const right = parseTerm(depth)
      const rightValue = right.pct ? left.value * right.value : right.value
      left = { value: op === '+' ? left.value + rightValue : left.value - rightValue, pct: false }
    }
    return left
  }

  function parseTerm(depth) {
    let left = parsePower(depth)
    while (isOp(peek(), ['*', '/'])) {
      const op = take().value
      const right = parsePower(depth)
      if (op === '/') {
        if (right.value === 0) throw new CalcError(ERROR.DIVISION_BY_ZERO, 'Division par zéro impossible.')
        left = { value: left.value / right.value, pct: false }
      } else {
        left = { value: left.value * right.value, pct: false }
      }
    }
    return left
  }

  function parsePower(depth) {
    const base = parseUnary(depth)
    if (isOp(peek(), ['^'])) {
      take()
      const exponent = parsePower(depth + 1) // associativité à droite
      if (base.value === 0 && exponent.value < 0) throw new CalcError(ERROR.DIVISION_BY_ZERO, 'Zéro à une puissance négative impossible.')
      const value = base.value ** exponent.value
      if (Number.isNaN(value)) throw new CalcError(ERROR.INVALID_INPUT, 'Puissance non réelle.')
      return { value, pct: false }
    }
    return base
  }

  function parseUnary(depth) {
    if (isOp(peek(), ['-', '+'])) {
      const sign = take().value === '-' ? -1 : 1
      const operand = parseUnary(depth + 1)
      return { value: sign * operand.value, pct: operand.pct }
    }
    return parsePostfix(depth)
  }

  function parsePostfix(depth) {
    let atom = parseAtom(depth)
    while (isOp(peek(), ['%'])) {
      take()
      atom = { value: atom.value / 100, pct: true }
    }
    return atom
  }

  function parseAtom(depth) {
    const token = take()
    if (!token) throw new CalcError(ERROR.INVALID_EXPRESSION, 'Expression incomplète.')
    if (token.type === 'num') return { value: token.value, pct: false }
    if (token.type === '(') {
      const inner = parseExpr(depth + 1)
      if (take()?.type !== ')') throw new CalcError(ERROR.INVALID_EXPRESSION, 'Parenthèse fermante manquante.')
      return { value: inner.value, pct: false }
    }
    if (token.type === 'fn') {
      if (take()?.type !== '(') throw new CalcError(ERROR.INVALID_EXPRESSION, `${token.value} attend des parenthèses.`)
      const args = [parseExpr(depth + 1).value]
      while (peek()?.type === ',') {
        take()
        args.push(parseExpr(depth + 1).value)
      }
      if (take()?.type !== ')') throw new CalcError(ERROR.INVALID_EXPRESSION, 'Parenthèse fermante manquante.')
      return { value: FUNCTIONS[token.value](args), pct: false }
    }
    throw new CalcError(ERROR.INVALID_EXPRESSION, `Élément inattendu : « ${token.value} ».`)
  }

  const result = parseExpr(0)
  if (pos < tokens.length) throw new CalcError(ERROR.INVALID_EXPRESSION, `Élément inattendu : « ${tokens[pos].value} ».`)
  return result.value
}

// ---------- Conversions ----------

// Chaque unité est exprimée en unité de base de sa grandeur (m, kg, l).
const UNITS = {
  length: { mm: 0.001, cm: 0.01, m: 1, km: 1000, in: 0.0254, ft: 0.3048, mi: 1609.344 },
  mass: { g: 0.001, kg: 1, t: 1000, lb: 0.45359237 },
  volume: { ml: 0.001, l: 1, gal: 3.785411784 },
}

function convertUnit(value, from, to) {
  const f = String(from).toLowerCase()
  const t = String(to).toLowerCase()
  const temps = ['c', 'f', 'k']
  if (temps.includes(f) && temps.includes(t)) {
    const celsius = f === 'c' ? value : f === 'f' ? ((value - 32) * 5) / 9 : value - 273.15
    if (celsius < -273.15) throw new CalcError(ERROR.INVALID_INPUT, 'Température sous le zéro absolu.')
    return t === 'c' ? celsius : t === 'f' ? (celsius * 9) / 5 + 32 : celsius + 273.15
  }
  for (const table of Object.values(UNITS)) {
    if (f in table && t in table) return (value * table[f]) / table[t]
  }
  throw new CalcError(ERROR.UNSUPPORTED, `Conversion non supportée : ${from} → ${to}.`)
}

function convertCurrency(amount, from, to, rate) {
  const f = String(from).toUpperCase()
  const t = String(to).toUpperCase()
  const cfa = ['XOF', 'XAF', 'FCFA']
  if (rate !== undefined && rate !== null) {
    const r = toNumber(rate, 'taux')
    if (r <= 0) throw new CalcError(ERROR.INVALID_INPUT, 'Le taux doit être positif.')
    return amount * r
  }
  if (cfa.includes(f) && t === 'EUR') return amount / EUR_TO_FCFA
  if (f === 'EUR' && cfa.includes(t)) return amount * EUR_TO_FCFA
  if (cfa.includes(f) && cfa.includes(t)) return amount
  throw new CalcError(ERROR.UNSUPPORTED, `Taux ${f} → ${t} non fourni : seule la parité FCFA/EUR (655,957) est connue. Donne le taux du jour.`)
}

// ---------- Mise en forme ----------

/** 1250000 → "1 250 000" (espace normale, lisible partout) ; décimales conservées jusqu'à 2. */
export function formatNumber(value, maxDecimals = 2) {
  const rounded = Number(value.toFixed(maxDecimals))
  const [int, dec] = String(Math.abs(rounded)).split('.')
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
  return `${rounded < 0 ? '-' : ''}${grouped}${dec ? ',' + dec : ''}`
}

function money(value) {
  return `${formatNumber(value, 0)} FCFA`
}

// ---------- Point d'entrée ----------

function run(input) {
  const op = input?.operation
  switch (op) {
    case 'expression': {
      const result = clean(evaluateExpression(input.expression))
      return { result, formatted: formatNumber(result, 6) }
    }
    case 'percent_of': {
      const result = clean((toNumber(input.base, 'base') * toNumber(input.percent, 'pourcentage')) / 100)
      return { result, formatted: formatNumber(result, 6) }
    }
    case 'percent_change': {
      const from = toNumber(input.from, 'valeur de départ')
      const to = toNumber(input.to, 'valeur d\'arrivée')
      if (from === 0) throw new CalcError(ERROR.DIVISION_BY_ZERO, 'Variation impossible depuis zéro.')
      const result = clean(((to - from) / Math.abs(from)) * 100)
      return { result, formatted: `${formatNumber(result, 2)} %` }
    }
    case 'add_percent': {
      const value = toNumber(input.value, 'valeur')
      const result = clean(value * (1 + toNumber(input.percent, 'pourcentage') / 100))
      return { result, formatted: formatNumber(result, 2), details: { tax: clean(result - value) } }
    }
    case 'remove_percent': {
      const value = toNumber(input.value, 'valeur')
      const divisor = 1 + toNumber(input.percent, 'pourcentage') / 100
      if (divisor === 0) throw new CalcError(ERROR.DIVISION_BY_ZERO, 'Pourcentage de -100 % impossible.')
      const result = clean(value / divisor)
      return { result, formatted: formatNumber(result, 2), details: { tax: clean(value - result) } }
    }
    case 'margin': {
      const cost = toNumber(input.cost, 'coût')
      const price = toNumber(input.price, 'prix de vente')
      if (price === 0) throw new CalcError(ERROR.DIVISION_BY_ZERO, 'Taux de marge impossible avec un prix de vente nul.')
      const amount = clean(price - cost)
      const marginRate = clean((amount / price) * 100)
      const markupRate = cost === 0 ? null : clean((amount / cost) * 100)
      return {
        result: amount,
        formatted: money(amount),
        details: { margin_rate_percent: marginRate, markup_percent: markupRate },
      }
    }
    case 'revenue': {
      const unit = toNumber(input.unit_price, 'prix unitaire')
      const qty = toNumber(input.quantity, 'quantité')
      if (qty < 0) throw new CalcError(ERROR.INVALID_INPUT, 'La quantité ne peut pas être négative.')
      const result = clean(unit * qty)
      return { result, formatted: money(result) }
    }
    case 'profit': {
      const revenue = toNumber(input.revenue, 'chiffre d\'affaires')
      const list = Array.isArray(input.costs) ? input.costs : [input.costs]
      const costs = list.reduce((sum, c, i) => sum + toNumber(c, `coût ${i + 1}`), 0)
      const result = clean(revenue - costs)
      return {
        result,
        formatted: money(result),
        details: { total_costs: clean(costs), profit_rate_percent: revenue === 0 ? null : clean((result / revenue) * 100) },
      }
    }
    case 'break_even': {
      const fixed = toNumber(input.fixed_costs, 'charges fixes')
      const price = toNumber(input.unit_price, 'prix unitaire')
      const variable = toNumber(input.unit_variable_cost, 'coût variable unitaire')
      const contribution = price - variable
      if (fixed < 0) throw new CalcError(ERROR.INVALID_INPUT, 'Les charges fixes ne peuvent pas être négatives.')
      if (contribution <= 0) {
        throw new CalcError(ERROR.INVALID_INPUT, 'Le prix doit être supérieur au coût variable : le seuil de rentabilité n\'existe pas.')
      }
      const exact = clean(fixed / contribution)
      const units = Math.ceil(exact)
      return {
        result: units,
        formatted: `${formatNumber(units, 0)} unités`,
        details: { exact_units: exact, revenue_threshold: clean(units * price), contribution_per_unit: clean(contribution) },
      }
    }
    case 'convert': {
      const result = clean(convertUnit(toNumber(input.value, 'valeur'), input.from, input.to))
      return { result, formatted: `${formatNumber(result, 4)} ${input.to}` }
    }
    case 'convert_currency': {
      const result = clean(convertCurrency(toNumber(input.amount, 'montant'), input.from, input.to, input.rate))
      const t = String(input.to).toUpperCase()
      return { result, formatted: ['XOF', 'XAF', 'FCFA'].includes(t) ? money(result) : `${formatNumber(result, 2)} ${t}` }
    }
    default:
      throw new CalcError(ERROR.UNSUPPORTED, `Opération inconnue : ${String(op)}.`)
  }
}

export function calculate(input) {
  try {
    return { ok: true, operation: input?.operation, ...run(input) }
  } catch (error) {
    if (error instanceof CalcError) return { ok: false, error: error.code, message: error.message }
    return { ok: false, error: ERROR.INVALID_INPUT, message: 'Entrée invalide.' }
  }
}

/** Définition de l'outil au format tool-use Anthropic — à ajouter à TOOLS après validation. */
export const CALCULATE_TOOL_DEFINITION = {
  name: 'calculate',
  description:
    'Calcule avec exactitude (JAMAIS de tête) : expressions, pourcentages, TVA, marges, chiffre d\'affaires, bénéfice, ' +
    'seuil de rentabilité, conversions d\'unités et de devises. À utiliser pour TOUT montant, pourcentage ou FCFA. ' +
    'Si le résultat est ok:false, explique le problème à l\'utilisateur, n\'invente pas de résultat.',
  input_schema: {
    type: 'object',
    properties: {
      operation: {
        type: 'string',
        enum: [
          'expression', 'percent_of', 'percent_change', 'add_percent', 'remove_percent', 'margin',
          'revenue', 'profit', 'break_even', 'convert', 'convert_currency',
        ],
      },
      expression: { type: 'string', description: 'operation=expression : ex. "(1 200 000 + 350 000) * 18%"' },
      base: { type: ['number', 'string'] },
      percent: { type: ['number', 'string'] },
      from: { type: ['number', 'string'], description: 'percent_change : valeur de départ ; convert/convert_currency : unité ou devise source (texte)' },
      to: { type: ['number', 'string'], description: 'percent_change : valeur d\'arrivée ; convert/convert_currency : unité ou devise cible (texte)' },
      value: { type: ['number', 'string'] },
      cost: { type: ['number', 'string'] },
      price: { type: ['number', 'string'] },
      unit_price: { type: ['number', 'string'] },
      quantity: { type: ['number', 'string'] },
      revenue: { type: ['number', 'string'] },
      costs: { type: ['array', 'number', 'string'] },
      fixed_costs: { type: ['number', 'string'] },
      unit_variable_cost: { type: ['number', 'string'] },
      amount: { type: ['number', 'string'] },
      rate: { type: ['number', 'string'], description: 'convert_currency : taux fourni (sauf FCFA↔EUR, parité fixe 655,957)' },
    },
    required: ['operation'],
  },
}
