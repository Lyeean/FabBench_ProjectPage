(() => {
// PAG centers from slide 1, relative to the 283 × 85 resist cross section.
const centers = [[41.8, 7.4], [47.3, 17.7], [55.9, 24.1], [71.1, 5.2], [64.0, 17.7], [57.7, 6.0], [85.6, 9.4], [69.4, 26.0], [62.7, 48.1], [68.3, 58.4], [76.8, 64.7], [92.0, 45.8], [84.9, 58.4], [78.6, 46.7], [90.3, 66.6], [10.7, 41.2], [16.2, 51.6], [24.7, 57.9], [40.0, 39.0], [32.9, 51.6], [26.6, 39.9], [54.5, 43.2], [38.3, 59.8], [99.0, 44.2], [76.5, 54.2], [185.7, 14.5], [191.2, 24.8], [199.7, 31.1], [214.9, 12.1], [207.9, 24.8], [201.6, 13.0], [229.5, 16.4], [213.2, 33.0], [274.0, 17.4], [251.5, 27.5], [206.6, 55.1], [235.8, 52.8], [222.4, 53.7], [250.4, 57.1], [183.8, 46.0], [176.7, 58.7], [198.4, 50.3], [242.9, 51.1], [114.5, 11.9], [120.1, 22.2], [128.6, 28.6], [143.8, 9.7], [136.7, 22.2], [130.4, 10.5], [158.4, 13.9], [142.1, 30.5], [164.7, 50.2], [151.4, 51.2], [112.7, 43.5], [99.3, 44.4], [127.3, 47.7], [171.8, 48.7], [112.4, 41.0], [104.4, 52.2], [128.8, 44.8], [110.5, 59.5], [135.9, 77.1], [120.9, 77.9], [143.9, 75.6]]
const el = id => document.getElementById(id)
const steps = [...document.querySelectorAll('.steps button')]
const clamp = t => Math.max(0, Math.min(1, t))
const fade = (id, value) => el(id).setAttribute('opacity', clamp(value))
const duration = 3200
const captions = [
  ['Resist coating','Photoacid generators are dispersed in the film. Green and orange mark its top and bottom surfaces.'],
  ['Exposure','Deep UV light passes through the mask opening, releasing acid in the exposed region.'],
  ['Post-exposure bake','Heat promotes acid diffusion and reactions that make the exposed resist soluble.'],
  ['Development','The developer removes soluble resist, opening a trench in the film.']
]
const media = document.querySelector('video')
let running = !matchMedia('(prefers-reduced-motion: reduce)').matches
let visible = false, time = 0, previous = 0, frame, active = -1

const particles = centers.map(([x,y],i) => {
  const center = x >= 97 && x < 173
  const dot = document.createElementNS('http://www.w3.org/2000/svg','ellipse')
  for (const [k,v] of Object.entries({cx:x,cy:y,rx:2.5,ry:3.9,fill:'#374d40'}))
    dot.setAttribute(k,v)
  el(center?'reacting':'molecules').append(dot)
  return {dot,x,y,center,phase:i*2.4}
})

function draw() {
  const t = time / duration
  const index = Math.floor(t)
  const p = t-index
  if (index !== active) {
    steps.forEach((button,i)=>button.setAttribute('aria-pressed', i===index))
    el('stageTitle').textContent=captions[index][0]
    el('stageInfo').textContent=captions[index][1]
    active=index
  }
  steps[index].style.setProperty('--progress',p*100+'%')
  fade('initial',(1-t)*9)
  fade('light',Math.min((t-1)*9,(2-t)*9))
  el('rays').setAttribute('stroke-dashoffset',-t*115)
  fade('exposed',(t-1)*3)
  fade('heat',Math.min((t-2)*9,(3-t)*9))
  el('waves').setAttribute('transform','translate(0 '+(3*Math.sin(t*20))+')')
  const reaction = clamp((t-2)*1.4)

  const depth = 85*clamp((t-3.08)*1.6)
  el('remaining').setAttribute('y',depth)
  const rinse = clamp((t-3.75)*6)
  const surface = -35+2*Math.sin(t*17)
  const wave = 'M0 '+surface+' q18 -5 35 0 t35 0 35 0 35 0 35 0 35 0 35 0 38 0'
  el('fluid').setAttribute('d',wave+' V0H173V'+depth+'H97V0H0Z')
  el('surface').setAttribute('d',wave)
  fade('wash',Math.min((t-3)*12,1-rinse))
  el('exposed').setAttribute('fill',rinse?'#f4f2ec':'#e6dfed')
  el('baked').setAttribute('opacity',reaction*(1-rinse))
  for (const {dot,x,y,center,phase} of particles) {
    const acid = center && t > 1.12 + y/145
    const drift = acid ? reaction*5 : 0
    dot.setAttribute('fill',acid?'#b02965':'#374d40')
    dot.setAttribute('cx',center ? Math.min(170,Math.max(100,x+drift*Math.sin(t*9+phase))) : x)
    dot.setAttribute('cy',Math.max(4,Math.min(81,y+drift*Math.cos(t*11+phase))))
    dot.setAttribute('opacity',clamp(5*t-y/85))
  }
}
function tick(now) {
  if(previous) time=(time+media.playbackRate*Math.min(100,now-previous))%(4*duration)
  previous=now
  draw()
  frame=requestAnimationFrame(tick)
}
function refresh(){
  cancelAnimationFrame(frame)
  previous=0
  running=!media.paused
  draw()
  if(visible && running) frame=requestAnimationFrame(tick)
}
media.addEventListener('play',refresh)
media.addEventListener('pause',refresh)
steps.forEach((button,i)=>button.onclick=()=>{
  toggle(false)
  time=(i+(i === 3 ? .96 : .88))*duration
  refresh()
})
time=duration*1.5
refresh()
new IntersectionObserver(([entry])=>{
  visible=entry.isIntersecting
  refresh()
}).observe(el('lithography'))
})()
