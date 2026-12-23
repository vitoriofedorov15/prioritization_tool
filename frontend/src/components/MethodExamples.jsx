import { useState } from 'react'
import { moscowExample, topsisExample, ratios, ahpExample, delphiExample } from '../pages/illustrations'

const blue = '#2854d4', accent = 'var(--chart-accent)', gray = '#8294ad'
const percent = n => (n * 100).toFixed(1) + '%'

function Slider({ label, value, set, min = 0, max = 100, display }) {
  return <label className="block text-sm mt-4">
    <span className="flex items-center justify-between gap-3"><span>{label}</span>
      <strong className="tabular-nums text-slate-900 bg-slate-100 px-2 py-1 rounded">{display ?? value + '%'}</strong>
    </span>
    <input type="range" min={min} max={max} value={value} aria-label={label}
      aria-valuetext={String(display ?? value + '%')} onChange={e => set(Number(e.target.value))} />
  </label>
}

function Note({ children }) {
  return <p aria-live="polite" className="text-sm leading-5 text-slate-700 border-t border-slate-200 pt-3 mt-2">{children}</p>
}

function Stacked({ parts }) {
  return <div className="flex overflow-hidden h-7 rounded my-2" aria-hidden="true">
    {parts.map(([size, color],i) => <span key={i} style={{width: size + '%', backgroundColor: color}} />)}
  </div>
}

function Moscow() {
  const [risk,setRisk] = useState(30)
  const scores = moscowExample(risk)
  return <>
    <h3>Who needs it most?</h3>
    <p className="guide-copy">Product wants a tracker first. Risk wants a document check. Each bar shows the weighted votes.</p>
    {['Status tracker','Document check'].map((name,i) => <div key={name} className="mt-4">
      <div className="flex justify-between text-sm font-medium"><span>{name}</span><strong>{scores[i].toFixed(1)}</strong></div>
      <Stacked parts={i ? [[risk,blue],[100-risk,accent]] : [[100-risk,blue],[risk,'#86a7ef']]} />
      <div className="flex justify-between text-xs text-slate-600"><span>Must {i ? risk : 100-risk}%</span><span>{i ? 'Could ' : 'Should '}{i ? 100-risk : risk}%</span></div>
    </div>)}
    <Slider label="Risk influence" value={risk} set={setRisk} min={5} max={95} />
    <Note>Product holds {100-risk}%. {scores[0] > scores[1] ? 'The tracker leads. Move Risk above two thirds to reverse the order.' : 'The document check now leads because Risk considers it essential.'} Won’t votes contribute zero points.</Note>
  </>
}

function Plot({label, children, x, y, left = 'Low', right = 'High'}) {
  return <svg viewBox="0 0 360 200" role="img" aria-label={label} className="block w-full max-w-[470px] mx-auto my-2 text-[12px] fill-slate-600">
    <text x="20" y="13">{y}</text>
    {[34,66,98,130,162].map(n => <path key={n} d={'M24 '+n+' H340'} stroke="#dce3ed" />)}
    <path d="M24 28 V162 H340" stroke="#94a3b8" fill="none" />
    {children}
    <text x="24" y="182">{left}</text><text x="182" y="193" textAnchor="middle">{x}</text>
    <text x="340" y="182" textAnchor="end">{right}</text>
  </svg>
}

function Topsis() {
  const [ease,setEase] = useState(7)
  const points = topsisExample(ease)
  const x = n => 53 + (n-3)*42, y = n => 144 - (n-3)*16
  return <>
    <h3>Which feature balances both goals?</h3>
    <p className="guide-copy">A has more impact. B is easier. Change the delivery estimate for C. All three have equal row weights.</p>
    <Plot label="Impact and ease of three options, with distances from C to the best and worst combinations" x="Ease of delivery" y="Impact" left="3" right="9">
      {[[3,3,'Worst'],[9,9,'Best']].map(([a,b,label]) => <g key={label}>
        <line x1={x(a)} y1={y(b)} x2={x(ease)} y2={y(7)} stroke={accent} strokeDasharray="5 3" strokeWidth="2"/>
        <rect x={x(a)-4} y={y(b)-4} width="8" height="8" fill={accent}/>
        <text x={x(a)+(a===3?10:-10)} y={y(b)+4} textAnchor={a===3?'start':'end'}>{label}</text>
      </g>)}
      {points.map((p,i) => <g key={i}>
        <circle cx={x(p.y)} cy={y(p.x)} r={i===2?7:5} fill={blue}/>
        <text x={x(p.y)+10} y={y(p.x)+4} fontWeight="bold">{'ABC'[i]}</text>
      </g>)}
    </Plot>
    <Slider label="Ease of C" min={4} max={8} value={ease} set={setEase} display={ease+' / 10'} />
    <Note>{points.map((p,i) => 'ABC'[i] + '  ' + p.score.toFixed(1)).join('   ·   ')}. Scores use normalized distances. The plot shows raw ratings.</Note>
  </>
}

function Kano() {
  const [level,setLevel] = useState(72)
  const curves = [
    ['Must-be',blue, t => 152 - 54*(1-(1-t)**3)],
    ['Performance',gray,t=>152-108*t,'8 4'],
    ['Attractive',accent,t=>98-54*t**3],
  ]
  return <>
    <h3>What happens as a feature improves?</h3>
    <p className="guide-copy">Imagine secure sign-in, faster transfers and a surprise cashback reward. The curves illustrate common reaction patterns.</p>
    <Plot label="Satisfaction curves for basic, performance and attractive features" x="Feature fulfillment" y="Customer satisfaction" left="Absent" right="Complete">
      <path d="M24 98H340" stroke={gray} strokeDasharray="4 4" />
      <line x1={24+3.16*level} x2={24+3.16*level} y1="32" y2="162" stroke={gray} strokeDasharray="2 3" />
      {curves.map(([name,color,fn,dash]) => <g key={name}>
        <polyline stroke={color} strokeDasharray={dash} fill="none" strokeWidth="3" points={Array.from({length:51},(_,i) => (24+316*i/50)+','+fn(i/50)).join(' ')} />
        <circle fill={color} cx={24+3.16*level} cy={fn(level/100)} r="5" stroke="white" strokeWidth="1.5"/>
      </g>)}
    </Plot>
    <div className="flex gap-3 flex-wrap text-xs">{curves.map(([name,color,,dash])=>
      <span key={name} className="inline-flex items-center gap-1">
        <svg width="20" height="6" aria-hidden="true"><path d="M0 3H20" stroke={color} strokeDasharray={dash} strokeWidth="3" /></svg>
        {name}
      </span>)}</div>
    <Slider label="Fulfillment" value={level} set={setLevel}/>
    <Note>{level<35 ? 'Missing basics cause frustration. Few customers miss a surprise reward.' : level<75 ? 'A basic need is nearly satisfied. Faster transfers keep improving the experience.' : 'A working sign-in feels normal. A well-executed surprise can still create delight.'}</Note>
  </>
}

function Ahp({ type2 }) {
  const [level,setLevel] = useState(2)
  const ratio = ratios[level]
  const w = ahpExample(ratio,type2)
  return <>
    <h3>How much should safety count?</h3>
    <p className="guide-copy">{type2 ? 'A verbal judgment represents a range of possible comparisons.' : 'Three numbers capture a low, typical and high estimate of each comparison.'}</p>
    <div className="text-center mt-5 text-sm">
      <div className="bg-blue-800 rounded-md text-white py-2 px-4 inline-block">Choose an onboarding change</div>
      <div className="w-px h-4 bg-slate-400 mx-auto"/>
      <div className="w-1/2 h-4 mx-auto border-t border-x border-slate-400"/>
      <div className="grid grid-cols-2 gap-3">{['Safety','Speed'].map((name,i)=>
        <div key={name} className={'p-3 rounded-md '+(i?'bg-slate-100 text-slate-950':'bg-blue-100 text-blue-950')}>
          {name}<strong className="block mt-1 text-xl tabular-nums">{percent(i?1-w:w)}</strong>
        </div>)}</div>
    </div>
    <Slider label="Safety over speed" value={level} set={setLevel} max={4}
      display={type2 ? ['Equal','Weak','Moderate','Strong','Absolute'][level] : ratio + ' to 1'}/>
    <Note>{type2 ? 'These two weights are the final output. You can apply them in a separate decision.' :
      'On a 1–9 scale, a document check rated 9 for safety and 3 for speed earns ' + (9*w+3*(1-w)).toFixed(2) + '. A shortcut rated 3 and 9 earns ' + (3*w+9*(1-w)).toFixed(2) + '.'}</Note>
  </>
}

function FuzzyTopsis({ ifs }) {
  const [value,setValue] = useState(65)
  const mu = Math.max(0, Math.min(1,(value-40)/20,(90-value)/15))
  if (ifs) return <>
    <h3>How much judgment is still open?</h3>
    <p className="guide-copy">An expert assigns 15% opposition to a feature. Divide the rest between support and hesitation.</p>
    <div className="mt-6"><Stacked parts={[[value,blue],[15,gray],[85-value,accent]]} /></div>
    {['Support','Opposition','Hesitation'].map((s,i)=><div className="flex justify-between py-2 border-b text-sm" key={s}>
      <span><span style={{color:[blue,gray,accent][i]}}>● </span>{s}</span><strong>{[value,15,85-value][i]}%</strong>
    </div>)}
    <Slider label="Support" value={value} set={setValue} max={85}/>
    <Note>The remaining {85-value}% expresses hesitation. This triple is one input to the distance calculation.</Note>
  </>
  return <>
    <h3>What does “high” mean?</h3>
    <p className="guide-copy">Try one example scale for impact. Values from 60 to 75 fully match “high”. The sloped edges allow partial matches.</p>
    <Plot label="Trapezoid for the term high with boundaries 40, 60, 75 and 90" x="Impact" y="Membership in “high”" left="0" right="100">
      <path d="M24 162 H150.4 L213.6 34 H261 L308.4 162 H340" fill="#dbeafe" stroke={blue} strokeWidth="3" />
      <path d={'M'+(24+3.16*value)+' 162 V'+(162-128*mu)+' H24'} stroke={accent} strokeDasharray="4 3" strokeWidth="2" fill="none"/>
      <circle cx={24+3.16*value} cy={162-128*mu} r="6" fill={accent}/>
      <text x="10" y="39">1</text><text x="10" y="162">0</text>
      {[40,60,75,90].map(t=><text key={t} x={24+3.16*t} y="177" textAnchor="middle">{t}</text>)}
    </Plot>
    <Slider label="Impact rating" value={value} set={setValue} display={value+' / 100'} />
    <Note>Membership is {mu.toFixed(2)}. The ranking compares the entire trapezoid for each label, including its uncertain edges.</Note>
  </>
}

function Delphi({ ifs }) {
  const [level,setLevel] = useState(2)
  const {panel,widths,confidence} = delphiExample(level,ifs)
  return <>
    <h3>Should the panel revisit this estimate?</h3>
    <p className="guide-copy">{ifs ? 'Compare hesitation across three expert judgments about one feature.' : 'Three experts rate impact as Medium. The bars show their uncertainty intervals.'}</p>
    <div className="my-5 space-y-4">{widths.map((w,i) => <div key={i} className="text-xs grid grid-cols-[52px_1fr_68px] gap-3 items-center">
      <span>Expert {'ABC'[i]}</span><div className="relative bg-slate-200 rounded-sm h-4">
        <div className="absolute h-full rounded-sm" style={{width:percent(w),left:ifs?0:percent((1-w)/2),background:i===1?accent:blue}} />
      </div>
      <span className="text-right tabular-nums">{ifs ? percent(w) : ((1-w)/2).toFixed(2)+'–'+((1+w)/2).toFixed(2)}</span>
    </div>)}</div>
    <Slider label={ifs?'B’s hesitation':'B’s confidence'} value={level} set={setLevel} max={3}
      display={ifs ? percent(panel[1]) : ['Very high','High','Medium','Low'][level]}/>
    <Note>Confidence index <strong>{percent(confidence)}</strong>. {ifs ? 'Hesitation spread is '+(Math.max(...panel)-Math.min(...panel)).toFixed(2)+'.' : 'Wider ranges reduce confidence even when the central estimates agree.'}</Note>
  </>
}

export default function MethodExample({ id }) {
  if (id === 'moscow') return <Moscow />
  if (id === 'topsis') return <Topsis />
  if (id === 'kano') return <Kano />
  if (id.startsWith('fuzzy_ahp')) return <Ahp type2={id.endsWith('2')} />
  if (id.endsWith('topsis')) return <FuzzyTopsis ifs={id.startsWith('intuitionistic')} />
  return <Delphi ifs={id.startsWith('intuitionistic')} />
}
