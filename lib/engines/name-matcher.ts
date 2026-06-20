// Multi-strategy name matching engine with confidence scoring

export interface NameMatchResult {
  score: number
  strategy: string
}

function normalize(name: string): string {
  return name.toLowerCase().replace(/[^a-z\s]/g, '').trim()
}

function tokenize(name: string): string[] {
  return normalize(name).split(/\s+/).filter(Boolean)
}

function sortTokens(tokens: string[]): string {
  return [...tokens].sort().join(' ')
}

// Levenshtein distance
function levenshtein(a: string, b: string): number {
  const m = a.length, n = b.length
  const dp = Array.from({ length: m + 1 }, (_, i) =>
    Array.from({ length: n + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0))
  )
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] = a[i - 1] === b[j - 1]
        ? dp[i - 1][j - 1]
        : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1])
    }
  }
  return dp[m][n]
}

function similarity(a: string, b: string): number {
  if (!a || !b) return 0
  if (a === b) return 1
  const dist = levenshtein(a, b)
  return 1 - dist / Math.max(a.length, b.length)
}

export function matchNames(nameA: string, nameB: string): NameMatchResult {
  if (!nameA || !nameB) return { score: 0, strategy: 'none' }

  const na = normalize(nameA)
  const nb = normalize(nameB)

  // 1. Exact match
  if (na === nb) return { score: 1.0, strategy: 'exact' }

  const ta = tokenize(nameA)
  const tb = tokenize(nameB)

  // 2. Reordered tokens match (Smith John == John Smith)
  if (sortTokens(ta) === sortTokens(tb)) return { score: 0.97, strategy: 'reordered' }

  // 3. All tokens of shorter name appear in longer name
  const shorter = ta.length <= tb.length ? ta : tb
  const longer = ta.length <= tb.length ? tb : ta
  if (shorter.every(t => longer.includes(t))) {
    return { score: 0.92, strategy: 'subset' }
  }

  // 4. Initial match: "J Smith" == "John Smith"
  const initialsMatch = (short: string[], long: string[]) => {
    if (short.length < long.length) {
      return short.every((t, i) => {
        const candidate = long.find(l => l.startsWith(t[0]))
        return t.length === 1 ? candidate !== undefined : long.includes(t)
      })
    }
    return false
  }
  if (initialsMatch(ta, tb) || initialsMatch(tb, ta)) {
    return { score: 0.82, strategy: 'initial' }
  }

  // 5. Fuzzy token matching
  let totalScore = 0
  const usedB = new Set<number>()
  for (const tokenA of ta) {
    let best = 0
    let bestIdx = -1
    for (let i = 0; i < tb.length; i++) {
      if (usedB.has(i)) continue
      const s = similarity(tokenA, tb[i])
      if (s > best) { best = s; bestIdx = i }
    }
    if (bestIdx >= 0) { usedB.add(bestIdx); totalScore += best }
  }
  const fuzzyScore = ta.length > 0 ? totalScore / Math.max(ta.length, tb.length) : 0

  if (fuzzyScore >= 0.85) return { score: fuzzyScore * 0.88, strategy: 'fuzzy' }
  if (fuzzyScore >= 0.7) return { score: fuzzyScore * 0.75, strategy: 'fuzzy-low' }

  return { score: fuzzyScore * 0.5, strategy: 'weak' }
}
