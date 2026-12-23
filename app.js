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
let lastReading, metal=false, compareSEM=false
function show(i) {
  if(lastReading===mode.key+i && Number(slider.value)===i)return
  lastReading=mode.key+i
  const dose=mode.key==='dose'?mode.value(i):mode.key==='focus'?Number(focusDose.value):16
  const focus=mode.key==='focus'?mode.value(i):0
  const radius=mode.key==='source'?mode.value(i):metal?'0.17':'0.25'
  $('#sourceImage').src='assets/construction/'+radius+'.png'
  $('#sourceValue').textContent=radius
  if(compareSEM) $('.pair b+b').textContent='SEM · '+radius
  $('#doseValue').textContent=dose+' mJ/cm²'
  $('#focusValue').textContent=focus+' nm'
  $('#plane').setAttribute('transform','translate(0 '+focus*.44+')')
  $('#bars').innerHTML=Array.from({length:11},(_,k)=>'<rect x="'+(5+k*3.8)+'" y="'+(26-2*k)+'" width="2.5" height="'+(5+2*k)+'" opacity="'+(10+k*3<=dose?1:.2)+'"/>').join('')
  $('#rays').setAttribute('stroke-width',dose/10)

  markPoint(i)
  slider.value = i
  $('output').textContent = mode.value(i)+' '+mode.unit
  slider.setAttribute('aria-valuetext', $('output').textContent)
}
function update() {
  show(Math.min(mode.count-1,Math.floor(video.currentTime*2)))
  if(!video.paused) requestAnimationFrame(update)
}
function toggle(state) {
  running = state
  if(state) video.play().catch(e=>{if(e.name!=='AbortError') toggle(false)})
  else video.pause()
  play.classList.toggle('playing',state)
  play.setAttribute('aria-label',state?'Pause':'Play')
}
let pending, objectURL
async function load(index) {
  pending?.abort()
  const request = pending = new AbortController()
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
  compareSEM = metal && mode.key==='source'
  lastReading = null
  $('#family').textContent = metal?'MetalSet':'TestPattern'
  $('.pair b').textContent = compareSEM?'Ref. SEM · 0.17':'Resist profile'
  $('.pair b+b').textContent = 'Generated SEM'
  $('.pair .legend').hidden = compareSEM
  video.setAttribute('aria-label',compareSEM?'Reference SEM at 0.17 and generated SEM at the selected source radius':'Resist profile on the left and generated SEM on the right')
  buildLesson()
  $('#observation').textContent = compareSEM
    ? 'The left SEM stays at radius 0.17. The right SEM follows the selected source. The curve uses the stored top-layer measurements for each source.'
    : ''
  slider.max = mode.count-1
  $('#ticks').replaceChildren(...Array.from({length:mode.count},(_,i)=>{
    const label=document.createElement('span')
    label.textContent=mode.value(i)
    return label
  }))
  const start = mode.key==='dose' ? 2 : Math.floor(mode.count/2)
  show(start)
  video.poster = base+'.jpg?v=21'
  video.onloadedmetadata = ()=>{
    slider.disabled = play.disabled = false
    video.currentTime=start/2+.05
    video.playbackRate=Number($('#speed').value)
    toggle(running)
  }
  const src = base+(video.canPlayType('video/mp4; codecs="avc1.64001F"')?'.mp4':'.webm')+'?v=21'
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
video.onplay=update
video.onerror=()=>{toggle(false);$('#observation').textContent='Playback unavailable. Showing the starting process setting.'}
tabs.forEach((tab,index)=>tab.onclick=()=>load(index))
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
function buildLesson(){
  const ys=traces[pattern.value][sweepKey()]
  const dose=mode.key==='dose'
  const first=ys[0], last=ys.at(-1), middle=ys[4]
  const low=Math.min(...ys), high=Math.max(...ys)
  const minIndex=ys.indexOf(low)
  let title,text,example
  if(dose){
    title='Higher dose leaves less positive resist'
    text='More exposure makes more of the film soluble. As the developer removes it, the green features shrink. Watch for narrow gaps opening at first and thin features disappearing at high dose.'
    example=`On this mask, the top layer covers ${ys[3].toFixed(1)}% of the field at 19 mJ/cm² and ${ys[7].toFixed(1)}% at 31 mJ/cm².`
  } else if(mode.key==='focus'){
    title='Defocus changes how sharply edges print'
    text='Moving away from the focal plane can soften corners and shorten line ends. Compare equal offsets on either side of zero. Their effects can differ, and the smallest edge error can occur off center.'
    example=`At ${focusDose.value} mJ/cm², mean edge distance is ${first.toFixed(3)} px at −28 nm, ${middle.toFixed(3)} px at 0 nm and ${last.toFixed(3)} px at +28 nm.`
  } else {
    title='The source changes which features print well'
    text='Changing the radius of the four illumination poles changes the range of light angles reaching the mask. Dense lines and isolated features can respond differently. Try another mask before choosing a radius.'
    example=`At 16 mJ/cm² and zero defocus, the smallest sampled mean edge distance is ${low.toFixed(3)} px at radius ${mode.value(minIndex)}. The largest is ${high.toFixed(3)} px.`
  }
  $('#lessonTitle').textContent=title
  $('#lessonText').textContent=text
  $('#takeaway').textContent=example
  $('#measure').textContent=dose?'Top resist coverage':'Mean edge distance to mask'
  const bottom=dose?0:Math.floor(low*100)/100
  const top=dose?100:Math.ceil(high*100)/100
  const points=ys.map((v,i)=>[53+i*352/(ys.length-1),108-90*(v-bottom)/(top-bottom||1)])
  const labels=[top,(top+bottom)/2,bottom].map((val,i)=>{
    const y=18+45*i
    return `<path d="M53 ${y}H405" stroke="#d6dacf"/><text x="44" y="${y+4}" text-anchor="end">${dose?val+'%':Number(val.toFixed(3))}</text>`
  }).join('')
  const axis={dose:'Dose (mJ/cm²)',focus:'Defocus (nm)',source:'Pole radius'}[mode.key]
  $('#curve').innerHTML=`<svg viewBox="0 0 430 160" aria-label="${axis} versus ${$('#measure').textContent}">
    ${labels}<polyline points="${points.join(' ')}" fill="none" stroke="#577161" stroke-width="2.5"/>
    ${points.map(([x,y],i)=>`<text x="${x}" y="128" text-anchor="middle">${mode.value(i)}</text><circle cx="${x}" cy="${y}" r="4"/>`).join('')}
    <text x="229" y="153" text-anchor="middle">${axis}</text></svg>`
}
function markPoint(i){
  const v=traces[pattern.value][sweepKey()][i]
  $('#reading').textContent=mode.key==='dose'?v.toFixed(1)+'%':v.toFixed(3)+' px'
  document.querySelectorAll('#curve circle').forEach((dot,j)=>dot.setAttribute('r',i===j?7:4))
}
$('#curve').onclick=e=>{
  if(slider.disabled)return
  const rect=$('#curve svg').getBoundingClientRect()
  const index=Math.round(((e.clientX-rect.left)/rect.width*430-53)/352*(mode.count-1))
  slider.value=index
  slider.oninput()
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
