// The encoder retrieves related text, including contradictions. Use an additional
// wording check before offering a group and keep every merge reversible.
const clean = text => text.normalize('NFKC').toLowerCase().trim().replace(/\s+/g,' ').replace(/[.!?]+$/, '')
const words = text => text.match(/[\p{L}\p{N}]+/gu) || []
const fillers = new Set('a an the of at on for and from to their our your its can should must shall allow enable let be able current users user customers customer applicants applicant in via as when'.split(' '))
const smallNumbers = 'zero one two three four five six seven eight nine ten eleven twelve'.split(' ')
const seconds = { second:1, minute:60, hour:3600 }

function normalize(text) {
  // Compare simple equivalent durations in the same units. Keep decimal,
  // compound and calendar quantities conservative.
  return text.replace(/\b[a-z]+\b/g, word => smallNumbers.includes(word) ? String(smallNumbers.indexOf(word)) : word)
    .replace(/(?<![.,\d])\b(\d{1,6})\s+(second|minute|hour)s?\b/g,
      (_,n,unit)=>String(Number(n)*seconds[unit]) + ' seconds')
    .replace(/\b(?:texted|text message|sms)\b/g,'sms')
    .replace(/\b(?:login|sign[- ]in)\b/g,'login')
    .replace(/\b(?:pin|code)s?\b/g,'code')
    .replace(/\b(?:expire|become invalid)\b/g,'expire')
}

function terms(text) {
  const aliases = text
    .replace(/\b(?:identity|id) (?:review|check|verification)\b/g, 'verification')
    .replace(/\bprogress\b/g, 'status')
    .replace(/\b(?:see|view|track|check|display|show|monitor)\b/g, 'view')
    .replace(/\bmobile (?:application|app)\b/g, 'app')
    .replace(/\b(?:block|reject|prevent|decline)\b/g, 'block')
    .replace(/\b(?:out[- ]of[- ]focus|blurry|blurred)\b/g, 'blurry')
    .replace(/\b(?:photos?|images?|pictures?)\b/g, 'image')
    .replace(/\b(?:uploads?|submissions?)\b/g, 'upload')
    .replace(/\b(?:top[- ]?ups?|add funds)\b/g, 'topup')
    .replace(/\b(?:try again|new attempt|retry)\b/g, 'retry')
    .replace(/\b(?:fails?|failed|failure)\b/g, 'failure')
    .replace(/\b(?:save|downloads?)\b/g, 'save')
    .replace(/\b(?:route|assign)\b/g, 'assign')
    .replace(/\b(?:tickets?|requests?)\b/g, 'request')
    .replace(/\b(?:staff|agents?)\b/g, 'staff')
    .replace(/\b(?:suggest|autocomplete)\b/g, 'suggest')
    .replace(/\b(?:home|residential)\b/g, 'home')
    .replace(/\b(?:types|typing)\b/g, 'type')
    .replace(/\b([a-z]{4,}[^su])s\b/g, '$1')
    .replace(/\b(?:notify|notification|notifications|alert)\b/g, 'notify')
  return new Set(words(aliases).filter(w => !fillers.has(w)))
}

function constraints(text) {
  // Conservatively keep different quantities, prohibitions, actors, actions
  // and delivery channels apart. These checks are hints, not a proof of intent.
  const numbers = text.match(/(?:[<>]=?\s*)?\d+(?:[.,]\d+)?%?/g) || []
  const flags = [
    /\b(no|not|never|cannot|without)\b|n['’]t\b/,
    /\b(forbid\w*|disallow\w*|deny|reject\w*|block\w*|prevent\w*|hide|hidden|prohibit\w*|disable\w*|declin\w*|suspend\w*|deactivat\w*|revok\w*)\b/,
    /\b(retry|new attempt|try again)\b/, /\b(reasons?|cause|why)\b/,
    /\bexpire\w*\b/, /\b(approve\w*|accept\w*)\b/,
    /\b(ascend\w*|oldest|first in)\b/, /\b(descend\w*|newest|last in)\b/,
    /\b(only|except|unless|excluding)\b/, /\b(before|prior to)\b/, /\bafter\b/,
    /\b(at least|minimum|more than|above)\b/, /\b(at most|maximum|less than|below)\b/,
    /\b(agent\w*|staff|admin\w*|employee\w*|analyst\w*)\b/, /\bguardian\w*\b/, /\bdependent\w*\b/,
    /\b(notif\w*|alert\w*|remind\w*)\b/, /\bpush\b/, /\bsms\b/, /\be-?mail\b/,
    /\b(unfreez\w*|unfroz\w*)\b/, /\b(automati\w*|automate)\b/,
    /\b(delet\w*|purge\w*|remov\w*)\b/, /\b(downloads?|save|export)\b/, /\b(uploads?|submit|submission)\b/,
    /\b(status|progress)\b/, /\b(fraud|internal)\b/, /\b(history|audit|timeline)\b/,
    /\b(explain\w*|estimat\w*)\b/, /\b(web|browser|website)\b/,
  ]
  const units = text.match(/\b(?:seconds?|minutes?|hours?|days?|weeks?|months?|years?|usd|eur|gbp)\b/g) || []
  return JSON.stringify([numbers,units,flags.map(re=>re.test(text))])
}

function describe(row) {
  const text = clean(row.description)
  const normalized = normalize(text)
  return { row, text, tokens:terms(normalized), constraints:constraints(normalized), title:clean(row.title) }
}

function pair(a,b,neighbors,threshold) {
  const exact = a.text === b.text
  const cosine = neighbors?.[a.row.id]?.find(n=>n.id===b.row.id)?.score ??
    neighbors?.[b.row.id]?.find(n=>n.id===a.row.id)?.score
  const shared = [...a.tokens].filter(t=>b.tokens.has(t)).length
  const overlap = 2 * shared / (a.tokens.size + b.tokens.size || 1)
  const sameTitle = !!a.title && a.title === b.title
  const compatible = a.constraints === b.constraints
  // Never inflate a weak semantic match just because the titles coincide.
  const score = exact ? 1 : cosine == null ? overlap : Math.max(cosine, (overlap + cosine) / 2)
  const similar = exact || (compatible && score >= threshold &&
    ((sameTitle && shared >= 1 && overlap >= 0.4) || (shared >= 2 && overlap >= 0.55)))
  return { score, cosine, overlap, sameTitle, compatible, similar, exact }
}

export function pairKey(a,b) {
  return JSON.stringify([a,b].map(row => [row.id, row.title, row.description, row.originals.map(d=>d.requirement_id)])
    .sort(([x],[y]) => x.localeCompare(y)))
}

export function separatePairs(group) {
  return group.flatMap((a,i)=>group.slice(i+1).map(b=>pairKey(a,b)))
}

export function compareRows(rows, neighbors, threshold, separate = new Set()) {
  const live = rows.filter(r=>r.status !== 'rejected' && r.description.trim()).map(describe)
  const byId = new Map(live.map(a=>[a.row.id, new Map()]))
  const edges = []
  for (const [i,a] of live.entries()) {
    for (const b of live.slice(i+1)) {
      const match = pair(a,b,neighbors,threshold)
      const dismissed = separate.has(pairKey(a.row,b.row))
      const info = { ...match, dismissed, eligible:match.similar && !dismissed }
      byId.get(a.row.id).set(b.row.id,{ ...info, row:b.row })
      byId.get(b.row.id).set(a.row.id,{ ...info, row:a.row })
      // Do not turn a confirmed group into a bridge through its chosen wording.
      if (info.eligible && a.row.originals.length===1 && b.row.originals.length===1)
        edges.push({ a:a.row, b:b.row, score:info.score })
    }
  }

  // Complete linkage: A~B and B~C never suffice to merge A and C.
  const groups = live.map(a=>[a.row])
  for (const {a,b} of edges.sort((x,y)=>y.score-x.score)) {
    const left = groups.find(g=>g.includes(a)), right = groups.find(g=>g.includes(b))
    if (left === right || !left.every(x=>right.every(y=>byId.get(x.id).get(y.id).eligible))) continue
    left.push(...right)
    groups.splice(groups.indexOf(right),1)
  }
  const suggested = groups.filter(g=>g.length>1)
  for (const group of suggested) group.sort((a,b)=>rows.indexOf(a)-rows.indexOf(b))
  return { byId, groups:suggested }
}
