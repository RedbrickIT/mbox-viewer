// Illustrations used inside the demo mailbox, drawn as SVG and rendered to PNG.
import { Resvg } from '@resvg/resvg-js'

const png = (svg, width) => Buffer.from(new Resvg(svg, { fitTo: { mode: 'width', value: width } }).render().asPng())

const waves = (y, color, amp, step, w = 1200, h = 700) => {
  let d = `M0 ${y}`
  for (let x = 0; x < w; x += step) d += ` q${step / 4} ${-amp} ${step / 2} 0 t${step / 2} 0`
  return `<path d="${d} V${h} H0 Z" fill="${color}"/>`
}

const tower = (x, base, s, lit) => `
  <g transform="translate(${x} ${base}) scale(${s})">
    ${lit ? '<path d="M0 -318 L-900 -470 L-900 -250 Z" fill="url(#beam)"/><path d="M0 -318 L900 -420 L900 -270 Z" fill="url(#beam2)"/>' : ''}
    <path d="M-150 14 Q-120 -34 -62 -30 L70 -34 Q132 -26 168 14 Z" fill="#2b2a4c"/>
    <path d="M-46 -30 L-30 -280 H30 L46 -30 Z" fill="#fdf6ec"/>
    <path d="M-42.8 -80 L-39.6 -130 H39.6 L42.8 -80 Z M-36.4 -180 L-33.2 -230 H33.2 L36.4 -180 Z" fill="#e4572e"/>
    <path d="M8 -30 L4 -280 H30 L46 -30 Z" fill="#2b2a4c" opacity=".14"/>
    <rect x="-42" y="-292" width="84" height="12" rx="3" fill="#2b2a4c"/>
    <rect x="-22" y="-340" width="44" height="48" fill="#ffd977"/>
    <path d="M-22 -340 V-292 M-7 -340 V-292 M7 -340 V-292 M22 -340 V-292" stroke="#2b2a4c" stroke-width="4"/>
    <path d="M-30 -340 Q0 -384 30 -340 Z" fill="#e4572e"/>
    <circle cx="0" cy="-366" r="5" fill="#2b2a4c"/>
    <rect x="-9" y="-62" width="18" height="32" rx="9" fill="#2b2a4c"/>
    <rect x="-6" y="-166" width="12" height="18" rx="6" fill="#2b2a4c"/>
    <path d="M78 -34 V-82 L112 -108 L146 -82 V-30 Z" fill="#fdf6ec"/><path d="M70 -80 L112 -114 L154 -80 Z" fill="#e4572e"/>
    <rect x="102" y="-72" width="18" height="18" fill="#ffd977"/>
  </g>`

const defs = `<defs>
  <linearGradient id="dusk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a3576"/><stop offset=".5" stop-color="#a5669c"/><stop offset=".8" stop-color="#f7a072"/><stop offset="1" stop-color="#ffd29d"/></linearGradient>
  <linearGradient id="day" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fc7e8"/><stop offset="1" stop-color="#e9f5f4"/></linearGradient>
  <linearGradient id="storm" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1f2740"/><stop offset="1" stop-color="#6d7f97"/></linearGradient>
  <linearGradient id="beam" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="#fff0b8" stop-opacity=".85"/><stop offset="1" stop-color="#fff0b8" stop-opacity="0"/></linearGradient>
  <linearGradient id="beam2" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff0b8" stop-opacity=".85"/><stop offset="1" stop-color="#fff0b8" stop-opacity="0"/></linearGradient>
</defs>`

const flyer = (x, y, s, c = '#fff') =>
  `<path transform="translate(${x} ${y}) scale(${s})" d="M-40 -8 Q-20 -26 0 0 Q20 -26 40 -8 Q20 -14 0 10 Q-20 -14 -40 -8Z" fill="${c}"/>`

export const dusk = () =>
  png(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 520">${defs}<rect width="1200" height="520" fill="url(#dusk)"/>
    <circle cx="300" cy="372" r="58" fill="#ffe9c2"/>${flyer(210, 150, 0.7)}${flyer(290, 110, 0.5)}${flyer(420, 190, 0.45)}
    ${waves(392, '#5b4a8a', 9, 150, 1200, 520)}${tower(820, 424, 1.02, true)}${waves(426, '#3f3a75', 10, 120, 1200, 520)}${waves(466, '#2b2a5c', 12, 200, 1200, 520)}</svg>`,
    1200
  )

export const storm = () => {
  const rain = Array.from({ length: 90 }, (_, i) => {
    const x = (i * 137) % 1260
    const y = (i * 71) % 520
    return `<path d="M${x} ${y} l-14 46" stroke="#c9d6e6" stroke-width="2" opacity=".35"/>`
  }).join('')
  return png(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 700">${defs}<rect width="1200" height="700" fill="url(#storm)"/>
    <path d="M0 120 Q160 40 330 110 T660 90 T980 120 T1200 80 V0 H0Z" fill="#161c30"/><path d="M905 70 l-46 110 h40 l-34 104 l92 -138 h-44 l34 -76z" fill="#fff0b8"/>
    ${waves(520, '#4b607a', 34, 240)}${tower(520, 566, 1.1, true)}${waves(560, '#33475f', 40, 300)}${waves(620, '#1f2f45', 30, 200)}${rain}</svg>`,
    1600
  )
}

/** Gerald, on the gallery rail, holding evidence. */
export const gerald = () =>
  png(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 800">${defs}<rect width="1200" height="800" fill="url(#day)"/>
    <ellipse cx="240" cy="190" rx="150" ry="34" fill="#fff" opacity=".8"/><ellipse cx="330" cy="162" rx="110" ry="36" fill="#fff" opacity=".8"/><ellipse cx="1010" cy="250" rx="140" ry="26" fill="#fff" opacity=".7"/>
    ${waves(560, '#5fa3bd', 10, 150, 1200, 800)}${waves(600, '#3f86a6', 12, 200, 1200, 800)}
    <rect y="664" width="1200" height="26" fill="#2b2a4c"/><path d="M120 690 V800 M420 690 V800 M720 690 V800 M1020 690 V800" stroke="#2b2a4c" stroke-width="16"/>
    <path d="M560 590 V664 M640 590 V664" stroke="#f3a13b" stroke-width="13"/><path d="M536 664 h44 M616 664 h44" stroke="#f3a13b" stroke-width="13" stroke-linecap="round"/>
    <path d="M330 520 Q400 440 520 420 Q560 300 650 250 Q740 214 800 268 Q834 306 800 372 Q770 440 762 500 Q730 606 590 606 Q440 606 330 520Z" fill="#fff"/>
    <path d="M250 540 Q390 400 560 430 Q660 450 650 510 Q560 580 420 560 Q330 556 250 540Z" fill="#9aa7b5"/><path d="M250 540 Q330 490 400 480 Q370 530 400 558 Q320 552 250 540Z" fill="#2f3340"/>
    <circle cx="748" cy="290" r="13" fill="#f6d04d"/><circle cx="750" cy="290" r="7" fill="#1b1b24"/><path d="M724 268 L772 276" stroke="#2f3340" stroke-width="7" stroke-linecap="round"/>
    <path d="M806 288 L898 312 Q912 324 900 334 L804 336 Z" fill="#f3a13b"/><circle cx="880" cy="326" r="6" fill="#d7352b"/>
    <g transform="translate(870 344) rotate(12)"><path d="M-74 0 Q-20 -36 44 -6 L84 -30 V34 L44 10 Q-20 38 -74 0Z" fill="#4f6f8f"/><path d="M-60 6 Q-16 28 36 8" stroke="#dfe8ee" stroke-width="8" fill="none"/><circle cx="-48" cy="-6" r="5" fill="#fff"/></g></svg>`,
    1600
  )

export const tideChart = () => {
  let d = 'M0 120'
  for (let x = 0; x <= 1040; x += 8) d += ` L${x} ${(120 - 62 * Math.sin(x / 41) - 16 * Math.sin(x / 160)).toFixed(1)}`
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
  return png(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1040 240"><rect width="1040" height="240" fill="#eef6f8"/><path d="${d} V200 H0Z" fill="#9ccbd8"/><path d="${d}" fill="none" stroke="#1d6a86" stroke-width="4"/>
    ${days.map((t, i) => `<text x="${74 + i * 148.5}" y="226" font-family="Helvetica" font-size="19" text-anchor="middle" fill="#33586a">${t}</text>`).join('')}</svg>`,
    1040
  )
}
