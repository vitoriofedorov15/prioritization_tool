const lines = {
  moscow: 'M4 5h16M4 10h13M4 15h9M4 20h5',
  topsis: 'M4 20 18 6m-7 0h7v7M4 14V4h10M10 20h10V10',
  kano: 'M3 4v16h18M5 16C15 16 15 8 20 4M5 15C7 8 11 7 19 7',
  fuzzy_ahp: 'M12 3v6M4 16v-4h16v4M12 9v7M2 16h4v4H2zM10 16h4v4h-4zM18 16h4v4h-4zM10 3h4v4h-4z',
  fuzzy_topsis: 'M2 18h20M3 18 8 5h4l5 13M8 18l5-9h4l4 9',
  fuzzy_delphi: 'M3 5h10M17 5h4M3 12h4M11 12h10M3 19h8M15 19h6M13 3v4h4V3zM7 10v4h4v-4zM11 17v4h4v-4z',
}
export default function MethodIcon({ method }) {
  const name = method.replace(/_type[12]$/, '').replace('intuitionistic_', 'fuzzy_')
  return <span className="inline-grid place-items-center w-10 h-10 rounded-lg bg-blue-50 text-blue-800 shrink-0">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" width="23" height="23" aria-hidden="true">
      <path d={lines[name]} />
    </svg>
  </span>
}
