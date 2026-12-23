// Small, synthetic teaching examples. Full uploads always run through the Python API.
export function moscowExample(risk) {
  const w = risk / 100
  // Product rates the tracker Must and precheck Could. Risk rates them Should and Must.
  const raw = [3 - w, 1 + 2*w]
  return raw.map(x => Math.round(x / Math.max(...raw) * 1000) / 10)
}

export function topsisExample(ease) {
  const points = [[9, 3], [3, 9], [7, ease]]
  const norms = [0,1].map(j => Math.hypot(...points.map(p => p[j])))
  return points.map(([x,y]) => {
    const near = Math.hypot((9-x)/norms[0], (9-y)/norms[1])
    const far = Math.hypot((3-x)/norms[0], (3-y)/norms[1])
    return { x, y, score: Math.round(far / (near+far) * 1000) / 10 }
  })
}

export const ratios = [1, 2, 3, 5, 9]
export function ahpExample(ratio, type2) {
  if (type2) return ratio / (1 + ratio)
  const inverse = {1:[1,1,1],2:[.4,.5,.6],3:[.28,.33,.38],5:[.17,.2,.25],9:[.1,.11,.12]}
  const mean = triple => triple.map(Math.sqrt).reduce((a,b) => a+b,0)/3
  const a = mean(ratio === 1 ? [1,1,1] : [ratio-.5,ratio,ratio+.5])
  return a / (a + mean(inverse[ratio]))
}

export function delphiExample(level, ifs) {
  const uncertainty = [.05, .1, .2, .3]
  const panel = [.1, uncertainty[level], .05]
  // Equal expert weights and one criterion. Type-2 uses the app's Medium interval.
  const widths = panel.map(u => ifs ? u : Math.min(1,.7+u) - Math.max(0,.3-u))
  return { panel, widths, confidence: 1 - widths.reduce((a,b) => a+b,0)/3 }
}
