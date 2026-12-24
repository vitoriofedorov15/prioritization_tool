// The case uses three MoSCoW criteria on a 0–3 scale. Sum their ratings in
// tenths to avoid rounding intermediate results. See examples/fintech-quarter.
export function readOptions(csv) {
  return csv.trim().split(/\r?\n/).slice(1).map(line => {
    const [name, ...values] = line.split(',')
    const [product, operations, risk, effort] = values.map(Number)
    const common = 3 * (11 - effort) + product + operations + risk
    return { name, ratings: [product, operations, risk].map(value => 3 * value + common) }
  })
}

export function scoreOptions(options, weights) {
  const sums = options.map(({ ratings }) => ratings.reduce((n, value, i) => n + value * weights[i], 0))
  const max = Math.max(...sums)
  return Object.fromEntries(options.map(({ name }, i) => [name, { score: Math.round(sums[i] * 1000 / max) / 10 }]))
}

// Keep all roles represented while distributing the remaining percentage.
export function adjust(weights, index, value) {
  const first = (index + 1) % 3
  const rest = 100 - value
  const next = [...weights]
  next[index] = value
  next[first] = Math.min(rest - 1, Math.max(1, Math.round(rest * weights[first] / (100 - weights[index]))))
  next[(index + 2) % 3] = rest - next[first]
  return next
}
