export const roles = ['Product', 'Operations', 'Risk']

export function draftRow(item) {
  return { id: item.requirement_id, title: item.title, description: item.description,
    originals: [item], status: 'pending', ratings: {} }
}

export function revise(row, changes) {
  return { ...row, ...changes, status: 'pending', ratings: {} }
}

export function mergeRows(rows, id, otherId) {
  return mergeGroup(rows, id, [otherId])
}

export function mergeGroup(rows, id, ids) {
  const keep = rows.find(row=>row.id === id)
  const others = rows.filter(row=>row.id !== id && ids.includes(row.id))
  if (!keep || !others.length || [keep,...others].some(r=>r.status === 'rejected')) return rows
  const originals = [keep,...others].flatMap(row=>row.originals)
  return rows.filter(row=>!others.includes(row)).map(row=>row === keep ? revise(row,{originals}) : row)
}

// An analyst can keep different requirements with the same title. Show which
// source each came from in both the ratings table and the ranking.
export function ratingTitles(rows) {
  const approved = rows.filter(r=>r.status === 'approved')
  const key = row => row.title.trim().toLowerCase().replace(/\s+/g,' ')
  return new Map(approved.map(row=>{
    const peers = approved.filter(r=>key(r)===key(row))
    if (peers.length === 1) return [row.id,row.title]
    const source = row.originals[0].source_id
    const suffix = ' · ' + (source || 'Draft') + ' #' + (peers.indexOf(row)+1)
    return [row.id, [...row.title].slice(0,120-suffix.length).join('') + suffix]
  }))
}

export function exportPayload(sources, rows, weights, confirmed) {
  if (!confirmed || rows.some(row => row.status === 'pending')) return null
  const parsed = Object.fromEntries(roles.map(role => [role, Number(weights[role])]))
  if (roles.some(role => !(parsed[role] > 0)) ||
      Math.abs(Object.values(parsed).reduce((a, b) => a + b, 0) - 1) > 1e-6) return null
  const titles = ratingTitles(rows)
  const decisions = rows.filter(row => row.status === 'approved')
    .map(({ id, description, originals, ratings }) =>
      ({ title: titles.get(id), description, originals, ratings, approved: true }))
  if (!decisions.length || decisions.some(d => roles.some(role => !d.ratings[role]))) return null
  return { sources, decisions, weights: parsed, weights_confirmed: true }
}
