const $ = selector => document.querySelector(selector)
const video = $('video'), play = $('#play'), slider = $('.track input'), pattern = $('#pattern')
const tabs = [...document.querySelectorAll('.tabs button')]
const modes = [
  {key:'dose', count:11, value:i=>10+i*3, unit:'mJ/cm²'},
  {key:'focus', count:9, value:i=>-28+i*7, unit:'nm'},
  {key:'source', count:9, value:i=>((17+i*2)/100).toFixed(2), unit:''}
]
const focusDose=$('#focusDose')
function sweepKey(){
  return mode.key==='focus' && focusDose.value==='16' ? 'focus16' : mode.key
}
let mode, running = !matchMedia('(prefers-reduced-motion: reduce)').matches
let lastReading, metal=false
function show(i) {
  if(lastReading===mode.key+i && Number(slider.value)===i)return
  lastReading=mode.key+i
  const dose=mode.key==='dose'?mode.value(i):mode.key==='focus'?Number(focusDose.value):16
  const focus=mode.key==='focus'?mode.value(i):0
  const radius=mode.key==='source'?mode.value(i):metal?'0.17':'0.25'
  $('#sourceImage').src='assets/construction/'+radius+'.png'
  $('#sourceValue').textContent=radius
  $('#doseValue').textContent=dose+' mJ/cm²'
  $('#focusValue').textContent=focus+' nm'
  $('#plane').setAttribute('transform','translate(0 '+focus*.44+')')
  $('#bars').innerHTML=Array.from({length:11},(_,k)=>'<rect x="'+(5+k*3.8)+'" y="'+(26-2*k)+'" width="2.5" height="'+(5+2*k)+'" opacity="'+(10+k*3<=dose?1:.2)+'"/>').join('')
  $('#rays').setAttribute('stroke-width',dose/10)

  slider.value = i
  $('output').textContent = mode.value(i)+' '+mode.unit
  slider.setAttribute('aria-valuetext', $('output').textContent)
}
let playbackFrame
function update() {
  if(video.paused) return
  show(Math.min(mode.count-1,Math.floor(video.currentTime*2)))
  playbackFrame = requestAnimationFrame(update)
}
function toggle(state) {
  running = state
  if(state) video.play().catch(e=>{if(e.name!=='AbortError') toggle(false)})
  else video.pause()
  play.classList.toggle('playing',state)
  play.setAttribute('aria-label',state?'Pause':'Play')
}
let pending, objectURL
async function load(index, autoplay = running) {
  running = autoplay
  pending?.abort()
  const request = pending = new AbortController()
  cancelAnimationFrame(playbackFrame)
  video.pause()
  video.onloadedmetadata = null
  video.removeAttribute('src')
  video.load()
  if (objectURL) URL.revokeObjectURL(objectURL)
  slider.disabled = play.disabled = true
  mode = modes[index]
  tabs.forEach((tab,i)=>tab.setAttribute('aria-pressed',i===index))
  focusDose.hidden=mode.key!=='focus'
  $('#doseValue').hidden=!focusDose.hidden
  const base = 'assets/'+pattern.value+'-'+sweepKey()
  $('#mask').src = 'assets/'+pattern.value+'.png'
  document.querySelectorAll('[data-param]').forEach(row=>row.classList.toggle('varying',row.dataset.param===mode.key))
  metal = pattern.value.startsWith('cell')
  lastReading = null
  $('#family').textContent = metal?'MetalSet':'TestPattern'
  updateCaption()
  $('#observation').textContent = ''
  slider.max = mode.count-1
  $('#ticks').replaceChildren(...Array.from({length:mode.count},(_,i)=>{
    const label=document.createElement('span')
    label.textContent=mode.value(i)
    return label
  }))
  const start = mode.key==='dose' ? 2 : Math.floor(mode.count/2)
  show(start)
  const version = metal && mode.key==='source' ? '?v=22' : '?v=21'
  video.poster = base+'.jpg'+version
  video.onloadedmetadata = ()=>{
    slider.disabled = play.disabled = false
    video.currentTime=start/2+.05
    video.playbackRate=Number($('#speed').value)
    toggle(running)
  }
  const src = base+(video.canPlayType('video/mp4; codecs="avc1.64001F"')?'.mp4':'.webm')+version
  // Local preview servers may omit HTTP byte ranges. Buffer each short clip for accurate seeking.
  if (location.protocol === 'file:') {
    video.src = src
    return
  }
  try {
    const response = await fetch(src,{signal:request.signal})
    if (!response.ok) throw Error(response.status)
    const blob = await response.blob()
    if (!request.signal.aborted) video.src = objectURL = URL.createObjectURL(blob)
  } catch (error) {
    if (!request.signal.aborted) video.src = src
  }
}
video.onplay=()=>{
  cancelAnimationFrame(playbackFrame)
  update()
}
video.onerror=()=>{toggle(false);$('#observation').textContent='Playback unavailable. Showing the starting process setting.'}
// Selecting a sweep starts it even after scrubbing or inspecting a process step.
tabs.forEach((tab,index)=>tab.onclick=()=>load(index,true))
focusDose.onchange=()=>load(1)
pattern.onchange=()=>load(modes.indexOf(mode))
$('#speed').onchange=e=>video.playbackRate=Number(e.target.value)
play.onclick=()=>toggle(video.paused)
slider.oninput=()=>{
  toggle(false)
  const i=Number(slider.value)
  video.currentTime=i/2+.05
  show(i)
}
function updateCaption(){
  $('#lessonTitle').textContent={
    dose:'Higher dose leaves less positive resist',
    focus:'Defocus changes how sharply edges print',
    source:'The source changes which features print well'
  }[mode.key]
}

load(0)
const menu=$('#menu')
menu.onclick=()=>menu.setAttribute('aria-expanded',menu.getAttribute('aria-expanded')!=='true')
document.addEventListener('click',e=>{if(e.target!==menu)menu.setAttribute('aria-expanded',false)})
document.addEventListener('keydown',e=>{if(e.key==='Escape')menu.setAttribute('aria-expanded',false)})
const links=[...document.querySelectorAll('#contents a')]
function highlight(){
  const active=links.filter(a=>$(a.hash).getBoundingClientRect().top<innerHeight*.45).pop()
  links.forEach(a=>a.classList.toggle('active',a===active))
}
addEventListener('scroll',highlight,{passive:true})
highlight()

$('#captions').onclick = () => {
  const caption = $('#lessonTitle')
  caption.hidden = !caption.hidden
  $('#captions').setAttribute('aria-pressed', String(!caption.hidden))
}

const wipe = $('#wipe')
wipe.addEventListener('input', () => {
  wipe.parentElement.style.setProperty('--cut', wipe.value+'%')
})
