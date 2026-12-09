// Renders resources/icon.svg to the PNGs electron-builder and the window use.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { Resvg } from '@resvg/resvg-js'

const svg = readFileSync(new URL('../resources/icon.svg', import.meta.url))
const render = (size) => new Resvg(svg, { fitTo: { mode: 'width', value: size } }).render().asPng()

mkdirSync(new URL('../build', import.meta.url), { recursive: true })
writeFileSync(new URL('../build/icon.png', import.meta.url), render(1024))
writeFileSync(new URL('../resources/icon.png', import.meta.url), render(512))
console.log('Icons written to build/icon.png and resources/icon.png')
