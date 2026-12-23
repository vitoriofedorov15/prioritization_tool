export function formatScore(method, score) {
  return ['fuzzy_topsis', 'intuitionistic_topsis', 'fuzzy_ahp_type1'].includes(method)
    ? score.toFixed(4) : score.toFixed(1)
}

export function ranking(results) {
  const sorted = Object.entries(results).sort((a, b) => b[1].score - a[1].score)
  let rank = 0
  return sorted.map(([name, row], i) => {
    if (!i || row.score !== sorted[i-1][1].score) rank = i + 1
    return { name, rank, ...row }
  })
}

export function scoreScale(method, rows) {
  if (method === 'fuzzy_ahp_type1') return rows[0]?.score || 1
  return ['fuzzy_topsis', 'intuitionistic_topsis'].includes(method) ? 1 : 100
}

// Encode the same fraction in both length and color, with extra contrast near the top.
export function barStyle(value, maximum = 100) {
  const fraction = maximum > 0 ? Math.max(0, Math.min(1, value / maximum)) : 0
  const strength = 0.3 * fraction + 0.7 * fraction ** 4
  const saturation = Math.round(30 + 54 * strength)
  const lightness = Math.round(74 - 24 * strength)
  return { width: fraction * 100 + '%', backgroundColor: 'hsl(224 ' + saturation + '% ' + lightness + '%)' }
}
