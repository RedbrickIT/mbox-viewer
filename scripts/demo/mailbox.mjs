// Builds the made-up mailbox used in the website screenshots: the inbox of Maren Holloway,
// keeper of Gull Rock Light. Every address uses the reserved .example domain.
import { dusk, gerald, storm, tideChart } from './art.mjs'

const P = {
  maren: ['Maren Holloway', 'maren@gullrock.example'],
  tobias: ['Tobias Finch', 'tobias@portwren.example'],
  odile: ['Odile Brandt', 'odile@saltandsons.example'],
  ansel: ['Ansel Pike', 'ansel@farskerry.example'],
  juniper: ['Juniper Holloway', 'juniper@holloway.example'],
  imogen: ['Dr. Imogen Vale', 'ivale@seabirds.example'],
  gerald: ['Gerald', 'gerald@gullrock.example'],
  tides: ['Tide Times Weekly', 'bulletin@tidetimes.example'],
  wick: ['Wick & Lens Supply', 'orders@wickandlens.example'],
  office: ['Office of Lights and Fog', 'inspections@lightsandfog.example'],
  digest: ["The Keepers' Digest", 'digest@keepers.example']
}

const DAY = 86_400_000
const b64 = (data) => Buffer.from(data).toString('base64').replace(/.{76}/g, '$&\r\n')
const word = (s) => (/^[\x20-\x7e]*$/.test(s) ? s : `=?utf-8?B?${Buffer.from(s).toString('base64')}?=`)
const addr = ([name, email]) => `"${name}" <${email}>`
let seq = 0

function part(type, data, headers = []) {
  return [`Content-Type: ${type}`, 'Content-Transfer-Encoding: base64', ...headers, '', b64(data)].join('\r\n')
}

function multipart(kind, parts) {
  const boundary = `=_${kind}_${++seq}`
  const body = parts.map((p) => `--${boundary}\r\n${p}`).join('\r\n')
  return `Content-Type: multipart/${kind}; boundary="${boundary}"\r\n\r\n${body}\r\n--${boundary}--`
}

function message({ from, to = P.maren, date, subject, text, html, inline = [], files = [], labels = ['Inbox'], headers = [] }) {
  let body = part('text/plain; charset=utf-8', text)
  if (html) {
    let rich = part('text/html; charset=utf-8', html)
    if (inline.length)
      rich = multipart('related', [
        rich,
        ...inline.map((i) => part('image/png', i.data, [`Content-ID: <${i.cid}>`, `Content-Disposition: inline; filename="${i.cid}.png"`]))
      ])
    body = multipart('alternative', [body, rich])
  }
  if (files.length)
    body = multipart('mixed', [
      body,
      ...files.map((f) => part(`${f.type}; name="${f.name}"`, f.data, [`Content-Disposition: attachment; filename="${f.name}"`]))
    ])
  const when = new Date(date)
  return [
    `From ${from[1]} ${when.toUTCString().replace(/^(\w+), (\d+) (\w+) (\d+) (\S+) GMT$/, '$1 $3 $2 $5 $4')}`,
    `From: ${addr(from)}`,
    `To: ${addr(to)}`,
    `Subject: ${word(subject)}`,
    `Date: ${when.toUTCString()}`,
    `Message-ID: <${++seq}@${from[1].split('@')[1]}>`,
    `X-Gmail-Labels: ${labels.join(',')}`,
    ...headers,
    'MIME-Version: 1.0',
    `${body.replace(/^From /gm, '>From ')}\r\n\r\n`
  ].join('\r\n')
}

const list = (id) => [`List-Id: <${id}>`, `List-Unsubscribe: <mailto:leave@${id}>`]

/** A few seconds of a (very quiet) foghorn as a WAV file. */
function foghorn() {
  const rate = 8000
  const n = rate * 6
  const buf = Buffer.alloc(44 + n)
  buf.write('RIFF', 0)
  buf.writeUInt32LE(36 + n, 4)
  buf.write('WAVEfmt ', 8)
  buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20)
  buf.writeUInt16LE(1, 22)
  buf.writeUInt32LE(rate, 24)
  buf.writeUInt32LE(rate, 28)
  buf.writeUInt16LE(1, 32)
  buf.writeUInt16LE(8, 34)
  buf.write('data', 36)
  buf.writeUInt32LE(n, 40)
  for (let i = 0; i < n; i++) buf[44 + i] = 128 + 50 * Math.sin((i / rate) * 2 * Math.PI * 92) * Math.sin((i / n) * Math.PI)
  return buf
}

const ics = (start, summary, location, description) => {
  const f = (d) => new Date(d).toISOString().replace(/[-:]|\.\d+/g, '')
  return `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Lights and Fog//EN\r\nBEGIN:VEVENT\r\nUID:${start}@lightsandfog.example\r\nDTSTART:${f(start)}\r\nDTEND:${f(start + 2 * 3_600_000)}\r\nSUMMARY:${summary}\r\nLOCATION:${location}\r\nDESCRIPTION:${description}\r\nORGANIZER;CN=Office of Lights and Fog:mailto:inspections@lightsandfog.example\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n`
}

const font = 'font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif'

const tidesHtml = (issue) => `
<div style="${font};color:#23303a;max-width:640px;margin:0 auto">
  <img src="cid:dusk" width="640" style="display:block;width:100%;border-radius:10px">
  <h1 style="font-size:28px;letter-spacing:-.02em;margin:22px 0 4px">Tide Times Weekly</h1>
  <p style="margin:0 0 18px;color:#5d7380">Issue ${issue}. In, then out, then in again.</p>
  <img src="cid:chart" width="640" style="display:block;width:100%;border-radius:8px">
  <h2 style="font-size:18px;margin:22px 0 6px">What the sea is up to</h2>
  <p style="margin:0 0 14px;line-height:1.6">A big spring tide arrives on Wednesday morning. If you left anything on the lower landing, it now belongs to the sea. Expect calmer water by the weekend and fog whenever it is least convenient.</p>
  <h2 style="font-size:18px;margin:22px 0 6px">Reader question</h2>
  <p style="margin:0 0 14px;line-height:1.6"><b>“Is it normal for a gull to know my schedule?”</b><br>Yes. We are sorry.</p>
  <a style="display:inline-block;background:#1d6a86;color:#fff;text-decoration:none;padding:11px 18px;border-radius:7px;font-weight:600" href="https://tidetimes.example/">See the full table</a>
</div>`

const geraldReportHtml = `
<div style="${font};font-size:15px;line-height:1.6;color:#22252b">
  <p style="margin:0 0 14px">Dear Maren,</p>
  <p style="margin:0 0 14px">Thank you for the photographs. I have now reviewed all fourteen months of evidence, and I can confirm that Gerald is a perfectly ordinary herring gull with an unusual amount of free time.</p>
  <img src="cid:gerald" width="560" style="display:block;width:100%;max-width:560px;border-radius:10px;margin:0 0 6px">
  <p style="margin:0 0 16px;font-size:13px;color:#6b7280">The subject on the gallery rail, holding what I believe was your lunch.</p>
  <p style="margin:0 0 6px"><b>My findings, in brief:</b></p>
  <ul style="margin:0 0 14px;padding-left:20px"><li>He is not lost.</li><li>He does understand the word “no”.</li><li>He has learned when the supply boat comes.</li></ul>
  <p style="margin:0 0 14px">The full report is attached, with a recording of the noise you asked about. It is not a foghorn.</p>
  <p style="margin:0">Warm regards,<br>Imogen</p>
</div>`

const receiptHtml = (no, rows, total) => `
<div style="${font};color:#22252b;max-width:560px;margin:0 auto">
  <h1 style="font-size:22px;margin:4px 0 2px">Thanks for your order</h1>
  <p style="margin:0 0 18px;color:#6b7280">Order ${no}, leaving on the next boat.</p>
  <table style="width:100%;border-collapse:collapse;font-size:14px">${rows.map(([a, b]) => `<tr><td style="padding:10px 0;border-top:1px solid #e5e7eb">${a}</td><td style="padding:10px 0;border-top:1px solid #e5e7eb;text-align:right">${b}</td></tr>`).join('')}
  <tr><td style="padding:12px 0;border-top:2px solid #22252b;font-weight:700">Total</td><td style="padding:12px 0;border-top:2px solid #22252b;text-align:right;font-weight:700">${total}</td></tr></table>
</div>`

/** HTML for the PDFs, rendered by capture.mjs. */
export const reportHtml = `<html><title>Gerald: findings and recommendations</title><body style="font-family:Georgia,serif;margin:56px 64px;color:#1f2328;line-height:1.55">
<p style="margin:0;color:#5d6b78">Coastal Seabird Institute</p><h1 style="font-size:30px;margin:6px 0 4px">Gerald: findings and recommendations</h1><p style="margin:0 0 22px;color:#5d6b78">Prepared for M. Holloway, Gull Rock Light</p>
<h2 style="font-size:18px">Summary</h2><p>One adult herring gull (<i>Larus argentatus</i>) was observed at Gull Rock Light over fourteen months. The bird was present on 412 of 425 days. On the other thirteen, the keeper was away.</p>
<h2 style="font-size:18px">Items taken</h2><table style="width:100%;border-collapse:collapse;font-size:15px">${[['Sandwiches', '61'], ['Fish, whole', '38'], ['Biscuits', '27 packets'], ['Left glove', '1'], ['Right glove', '1, two weeks later']].map(([a, b]) => `<tr><td style="padding:7px 0;border-top:1px solid #d5dae0">${a}</td><td style="padding:7px 0;border-top:1px solid #d5dae0;text-align:right">${b}</td></tr>`).join('')}</table>
<h2 style="font-size:18px;margin-top:26px">Recommendations</h2><ol><li>Eat indoors.</li><li>Do not negotiate. He keeps records.</li><li>Consider giving him a job title.</li></ol></body></html>`

export const certificateHtml = `<html><title>Certificate of Inspection</title><body style="font-family:Georgia,serif;margin:70px 64px;text-align:center;color:#1f2328"><p>Office of Lights and Fog</p><h1 style="font-size:32px">Certificate of Inspection</h1><p style="font-size:18px;line-height:1.7">The lamp at Gull Rock Light was examined and found to be<br><b>bright, round and pointing at the sea.</b></p></body></html>`

export function buildMailbox({ report, certificate }) {
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const at = (days, h, m = 0) => today - days * DAY + h * 3_600_000 + m * 60_000
  const images = { dusk: dusk(), storm: storm(), gerald: gerald(), chart: tideChart() }
  const jpg = 'image/png'
  const out = []
  const add = (m) => out.push(m)

  // The recent messages, which are the ones visible in screenshots.
  add({ from: P.imogen, date: at(1, 9, 42), subject: 'Gerald: findings and recommendations', labels: ['Inbox', 'Gerald', 'Starred'], text: 'Dear Maren, thank you for the photographs. I have now reviewed all fourteen months of evidence, and I can confirm that Gerald is a perfectly ordinary herring gull with an unusual amount of free time.', html: geraldReportHtml, inline: [{ cid: 'gerald', data: images.gerald }], files: [{ name: 'gerald-report.pdf', type: 'application/pdf', data: report }, { name: 'gerald-on-the-rail.png', type: jpg, data: images.gerald }, { name: 'not-a-foghorn.wav', type: 'audio/wav', data: foghorn() }] })
  add({ from: P.gerald, date: at(1, 7, 3), subject: 'fish', labels: ['Inbox', 'Gerald', 'Unread'], text: 'fish?' })
  add({ from: P.tides, date: at(2, 6), subject: 'This week: a big one on Wednesday', labels: ['Inbox', 'Newsletters'], headers: list('tidetimes.example'), text: 'A big spring tide arrives on Wednesday morning. If you left anything on the lower landing, it now belongs to the sea.', html: tidesHtml(212), inline: [{ cid: 'dusk', data: images.dusk }, { cid: 'chart', data: images.chart }] })
  add({ from: P.odile, date: at(2, 16, 20), subject: 'Boat on Thursday, weather allowing', labels: ['Inbox', 'Supplies'], text: "I have your lamp oil, the good biscuits and a parcel that rattles. I'll be at the lower landing by ten if the swell behaves. Please keep the gull away from the crates this time.\n\nOdile" })
  add({ from: P.ansel, date: at(3, 21, 14), subject: 'Re: Were you flashing at me?', labels: ['Inbox', 'Keepers'], headers: ['In-Reply-To: <x@gullrock.example>'], text: "I was saying good evening. It takes eleven minutes in Morse, so I'd appreciate it if you stayed until the end next time.\n\nAnsel\nFar Skerry Light" })
  add({ from: P.office, date: at(4, 10), subject: 'Invitation: annual lens polishing', labels: ['Inbox', 'Inspections'], text: 'You are invited to the annual polishing of the Gull Rock lens. Cloths will be provided. Please do not use your sleeve again.', files: [{ name: 'lens-polishing.ics', type: 'text/calendar', data: ics(today + 9 * DAY + 10 * 3_600_000, 'Annual lens polishing', 'Gull Rock Light, top of the stairs', 'Cloths will be provided. Please do not use your sleeve again.') }] })
  add({ from: P.juniper, date: at(5, 18, 32), subject: 'Your postcard arrived (wet)', labels: ['Inbox', 'Family', 'Starred'], text: "It took nine days and I think a wave read it first, but the picture is lovely. The kids have put it on the fridge. When are you next on dry land?\n\nJ x", files: [{ name: 'the-storm-from-the-landing.png', type: jpg, data: images.storm }] })
  add({ from: P.wick, date: at(6, 11, 5), subject: 'Your order WL-2291 is on its way', labels: ['Inbox', 'Supplies', 'Receipts'], text: 'Thanks for your order. Lamp oil, a brass polish and one large net are leaving on the next boat.', html: receiptHtml('WL-2291', [['Lamp oil, 20 litres', '$84.00'], ['Brass polish', '$9.50'], ['Net, large, “for a gull”', '$31.00']], '$124.50') })
  add({ from: P.gerald, date: at(6, 7, 1), subject: 'net', labels: ['Inbox', 'Gerald'], text: 'i saw the net' })
  add({ from: P.office, date: at(9, 9, 30), subject: 'Your lamp passed its inspection', labels: ['Inbox', 'Inspections'], text: 'Congratulations. The lamp at Gull Rock was found to be bright, round and pointing at the sea. Your certificate is attached.', files: [{ name: 'certificate-of-inspection.pdf', type: 'application/pdf', data: certificate }] })
  add({ from: P.tobias, date: at(11, 14, 10), subject: 'Fwd: Complaint about a gull', labels: ['Inbox', 'Gerald'], text: "Maren, this is the third one this month. He has started taking the ferry.\n\nTobias\nPort Wren Harbour Office" })

  // Older mail, to give the sidebar and search something to work with.
  let seed = 7
  const rnd = () => (seed = (seed * 16_807) % 2_147_483_647) / 2_147_483_647
  const pick = (a) => a[Math.floor(rnd() * a.length)]
  const every = (from, step, until, fn) => {
    for (let d = from, i = 0; d < until; d += step * (0.7 + rnd() * 0.6), i++) fn(Math.round(d), i)
  }
  const sky = ['Clear, light wind from the west.', 'Fog until noon, then more fog.', 'Rain, sideways.', 'Heavy swell. Kettle fell off the stove.', 'Calm. Suspiciously calm.', 'Snow on the gallery, swept twice.']
  const seen = ['Two trawlers and a yacht going the wrong way.', 'One ferry, on time.', 'Nothing at all.', 'A whale, or a very patient rock.', 'Seven gulls. One was Gerald.']
  every(13, 7, 1300, (d) => add({ from: P.maren, to: P.office, date: at(d, 22, 5), subject: `Logbook: ${new Date(at(d, 12)).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}`, labels: ['Sent', 'Logbook'], text: `Weather: ${pick(sky)}\nSeen: ${pick(seen)}\nLamp lit at dusk and out at dawn.\n\nM. Holloway` }))
  every(16, 7, 1250, (d, i) => add({ from: P.tides, date: at(d, 6), subject: pick(['Neap tides and other disappointments', 'This week: in, then out', 'Spring tide warning for low landings', 'Moon full, sea busy']), labels: ['Newsletters'], headers: list('tidetimes.example'), text: 'Your weekly tide table for Gull Rock and Port Wren.', html: tidesHtml(210 - i), inline: [{ cid: 'chart', data: images.chart }] }))
  every(14, 9, 430, (d) => add({ from: P.gerald, date: at(d, 7), subject: pick(['fish', 'sandwich', 'window', 'hello', 'more fish']), labels: ['Inbox', 'Gerald'], text: pick(['fish', 'you left the window open. thank you', 'i am outside', 'is it lunch']) }))
  every(20, 26, 1200, (d, i) => add({ from: P.wick, date: at(d, 11), subject: `Your order WL-${2280 - i * 9} is on its way`, labels: ['Supplies', 'Receipts'], text: 'Thanks for your order. It is leaving on the next boat.', html: receiptHtml(`WL-${2280 - i * 9}`, [['Lamp oil, 20 litres', '$84.00'], [pick(['Wicks, box of 12', 'Brass polish', 'Storm glass', 'Ginger biscuits']), '$12.00']], '$96.00'), files: i % 3 ? [] : [{ name: `invoice-WL-${2280 - i * 9}.pdf`, type: 'application/pdf', data: certificate }] }))
  every(18, 30, 1200, (d) => add({ from: P.ansel, date: at(d, 21), subject: pick(['Re: Chess, your move', 'Your lamp is slightly slow', 'Re: Were you flashing at me?', 'Fog your end?']), labels: ['Inbox', 'Keepers'], headers: ['In-Reply-To: <y@gullrock.example>'], text: 'Bishop to e5. Also your lamp is running a second slow, not that anyone but me would notice.\n\nAnsel' }))
  every(25, 30, 1200, (d, i) => add({ from: P.digest, date: at(d, 8), subject: `The Keepers' Digest, no. ${88 - i}`, labels: ['Newsletters', 'Keepers'], headers: list('keepers.example'), text: 'In this issue: stairs, a correspondence. Members share their favourite step.' }))
  every(22, 38, 1200, (d) => add({ from: P.odile, date: at(d, 15), subject: pick(['Boat on Tuesday', 'No boat this week, sorry', 'Left your crate on the landing']), labels: ['Inbox', 'Supplies'], text: 'Swell permitting. If I wave both arms, it means no.\n\nOdile' }))
  every(30, 45, 1200, (d, i) => add({ from: P.juniper, date: at(d, 18), subject: pick(['Come for dinner', 'Re: Birthday plans', 'Photos from the beach', 'Are you eating properly?']), labels: ['Inbox', 'Family'], text: 'The kids want to know if you can see our house from up there.\n\nJ x', files: i % 2 ? [] : [{ name: 'postcard.png', type: jpg, data: images.dusk }] }))
  every(40, 60, 900, (d, i) => add({ from: P.imogen, date: at(d, 13), subject: pick(['Re: The gull is back', 'Re: Gull photographs', 'Seabird count, spring']), labels: ['Inbox', 'Gerald'], text: 'Please keep photographing the gull. This is wonderful data.\n\nImogen', files: i % 2 ? [] : [{ name: 'gull-sightings.csv', type: 'text/csv', data: 'date,time,item\n2025-03-02,12:04,sandwich\n2025-03-02,12:06,second sandwich\n' }, { name: 'gull.png', type: jpg, data: images.gerald }] }))
  every(45, 180, 1200, (d) => add({ from: P.office, date: at(d, 9), subject: 'Notice of lamp inspection', labels: ['Inbox', 'Inspections'], text: 'An inspector will visit. They will want tea.', files: [{ name: 'inspection-notice.pdf', type: 'application/pdf', data: certificate }] }))

  return out.sort((a, b) => a.date - b.date).map(message).join('')
}
