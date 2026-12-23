(() => {
  const flow=document.querySelector('#flowSteps')
  const control=document.querySelector('#pipelinePlay')
  const scrub=document.querySelector('#compare input')
  const img=(name,cls='')=>`<img alt="" class="${cls}" src="assets/construction/${name}.png?v=21">`
  const cell=(name,cls)=>img('cell10004/'+name,cls)
  const frame=(body,label)=>`<figure><div>${body}</div><figcaption>${label}</figcaption></figure>`
  const layers=d=>cell('resist_down'+d)+cell('resist_top'+d,'upper')
  // Conceptual signal flow only. The SEM is the stored result for this dose.
  function renderer(d){
    const rows=[[62,105,148],[33,69,105,141,177],[62,105,148]]
    const y=i=>106+31*i
    const nodes=rows.map((xs,i)=>xs.map(x=>
      `<circle cx="${x}" cy="${y(i)}" r="7" fill="currentColor" stroke="#fff" stroke-width="2"/>`
    ).join(''))
    const edges=rows.slice(1).map((xs,i)=>xs.map(x=>rows[i].map(a=>
      `<path d="M${a} ${y(i)}L${x} ${y(i+1)}"/>`
    ).join('')).join('')).join('')
    return `<div class="renderer">
      <div class="contours">${cell('resist_top'+d)}${cell('resist_down'+d)}</div>
      <svg viewBox="0 0 210 210" role="img" aria-label="Neural renderer schematic. Top and bottom resist contours condition ControlNet.">
        <text x="62" y="76">Top</text><text x="148" y="76">Bottom</text>
        <g fill="none" stroke="#adb9ae" stroke-width="1.5">
          <path d="M62 81V106M148 81V106M62 81L105 106L148 81"/>${edges}
        </g>
        <g clip-path="url(#signalFront)" fill="none" stroke="#ba713c" stroke-width="1.6">
          <path d="M62 81V106M148 81V106M62 81L105 106L148 81"/>${edges}
        </g>
        <defs><clipPath id="signalFront"><rect width="210" height="178"/></clipPath></defs>
        ${nodes.map((dots,i)=>`<g class="neurons" style="--row:${i}">${dots}</g>`).join('')}
        <text x="105" y="199" font-size="16" font-weight="800">ControlNet</text>
      </svg>
    </div>`
  }
  const grid=Array.from({length:99},(_,i)=>`<i class="${i===47||i===49?'point':''}"></i>`).join('')
  const search=img('layout','layoutMap')+'<i class="sweep"></i><i class="roi"><img alt="" src="assets/construction/cell10004/mask.png"></i>'
  const gauge=cell('mask')+'<svg viewBox="0 0 512 512"><path d="M246 266H270 M258 266V310 M246 310H270" stroke="#ffc567" stroke-width="7"/></svg>'
  const box='<svg class="box" viewBox="0 0 512 512"><rect x="206" y="199" width="161" height="125" rx="4" fill="none" stroke="#ffc567" stroke-width="6"/></svg>'
  const choices=[...document.querySelectorAll('#doseChoice button')]
  const timeline=document.querySelector('#flowTime')
  const phases=[
    ['Mask design','Find a hotspot candidate','Scan the layout and isolate a representative pattern. The gold line marks the linewidth gauge on cell10004.',
      frame(search+'<div class="clip">'+gauge+'</div>','Layout search')],
    ['Sampling','Sample the process grid','Each source covers 9 defocus levels and 11 doses. The highlighted point sets the exposure for this pass.',
      frame('<div class="matrix">'+grid+'</div>'+img('0.17','pupil'),'Focus × dose')],
    ['Simulation','From film to resist profile','Coat, expose, bake and develop the film. The camera moves overhead to show the same top and bottom contours used for rendering.',
      frame('<canvas width="512" height="512" role="img" aria-label="3D resist process and overhead view of the two simulated contours"></canvas>','3D resist')],
    ['SEM rendering','From contours to SEM','A ControlNet model trained on real wafer SEM images uses both resist contours to render bright edges.',
      frame('','Generated SEM')],
    ['Annotation','Check for bridging','',frame('','Top layer')]
  ]
  flow.innerHTML=phases.map(([label,,,content],i)=>`<div class="phase"><button><span>0${i+1}</span> ${label}</button>${content}</div>`).join('')
  const buttons=[...flow.querySelectorAll('button')]
  const labels=[...flow.querySelectorAll('figcaption')]
  const images=flow.querySelectorAll('figure>div')
  const points=flow.querySelectorAll('.matrix i')
  const profile=createProfile(flow.querySelector('canvas'))
  const starts=[0,3300,6300,16400,22200,25800]
  const duration=starts.at(-1)
  let playing=!matchMedia('(prefers-reduced-motion: reduce)').matches
  let time=0,visible=false,previous=0,frameId,current=-1,manual=null,dose
  const clamp=v=>Math.max(0,Math.min(1,v))
  function selectDose(d){
    dose=d
    current=-1
    choices.forEach(btn=>btn.setAttribute('aria-pressed',Number(btn.dataset.dose)===d))
    points.forEach((dot,i)=>dot.classList.toggle('point',i===44+(d-10)/3))
    images[3].innerHTML=layers(d)+cell('sem'+d,'reveal')+renderer(d)
    images[4].innerHTML=cell('sem'+d)+cell('resist_top'+d,'tint')+(d===19?box:'')
    labels[4].textContent=d===25?'5 regions · no bridge':'4 regions · bridge'
    phases[4][2]=d===25?'The top contour preserves five separate regions. Watch the center gap when the next pass lowers the dose to 19 mJ/cm².':'Two central features have joined at the lower dose. The gold box marks the bridge recorded in the dataset.'
  }
  function follow(smooth){
    if(flow.scrollWidth<=flow.clientWidth)return
    const stage=buttons[current].parentElement
    flow.scrollTo({left:stage.offsetLeft+(stage.offsetWidth-flow.clientWidth)/2,behavior:smooth?'smooth':'instant'})
  }
  window.addEventListener('resize',()=>follow(false))
  function draw(){
    const index=starts.findIndex(v=>v>time)-1
    const p=(time-starts[index])/(starts[index+1]-starts[index])
    if(current!==index){
      buttons.forEach((btn,i)=>{
        btn.setAttribute('aria-pressed',i===index)
        btn.parentElement.classList.toggle('active',i===index)
      })
      document.querySelector('#phaseTitle').textContent=phases[index][1]
      document.querySelector('#phaseText').textContent=phases[index][2]
      current=index
      follow(playing)
    }
    const set=(key,value)=>flow.style.setProperty('--'+key,value)
    const pulse=Math.sin(Math.PI*p)
    set('progress',100*p+'%')
    set('scan',clamp(p*1.6)*100+'%')
    const travel=index===0?clamp(p/.36):1
    set('rx', (12+38*travel)+'%')
    set('ry', (10+21*travel)+'%')
    set('zoom',1+1.15*clamp((travel-.72)*3.6))
    set('match',clamp((travel-.85)/.15))
    set('gauge',index===0?clamp((p-.52)*4):1)
    set('clip',index===0?clamp((p-.46)*5):1)
    const maskLabel=index===0&&p<.55?'Layout search':'cell10004 · g000'
    if(labels[0].textContent!==maskLabel) labels[0].textContent=maskLabel
    const pupil=index===1?clamp(2-5*p):0
    set('pupil',pupil)
    const selection=pupil>.5?'Quadrupole · 0.17':dose+' mJ/cm² · 0 nm'
    if(labels[1].textContent!==selection)labels[1].textContent=selection
    if(index===1 || points[0].style.opacity) points.forEach((dot,i)=>dot.style.opacity=index===1 ? (i>165*(p-.3) ? .24 : 1) : "")
    const view = profile(dose,index<2 ? .645 : index===2 ? p : 1)
    if(labels[2].textContent!==view) labels[2].textContent=view
    set('tint',index===4?.34+.48*pulse:.34)
    set('box',index===4?1+.22*pulse:1)
    const renderTime=index<3?0:index===3?p:1
    const diagram=manual===null?clamp((.55-renderTime)/.1):0
    const signal=clamp((renderTime-.06)/.35)
    images[3].style.setProperty('--diagram',diagram)
    images[3].style.setProperty('--signal',signal)
    const caption=diagram>0?'Neural renderer':renderTime<.85?'Resist → SEM':'Generated SEM'
    if(labels[3].textContent!==caption)labels[3].textContent=caption
    const reveal=manual??(100*clamp((renderTime-.55)/.30))
    set('reveal',reveal+'%')
    scrub.value=Math.round(reveal)
    timeline.value=Math.round(time/duration*1000)
    timeline.style.setProperty('--elapsed',timeline.value/10+'%')
  }
  function tick(now){
    if(previous)time+=Math.min(100,now-previous)
    if(time>=duration){
      time-=duration
      selectDose(dose===25?19:25)
    }
    previous=now
    draw()
    frameId=requestAnimationFrame(tick)
  }
  function refresh(){
    cancelAnimationFrame(frameId)
    previous=0
    control.classList.toggle('playing',playing)
    control.setAttribute('aria-label',playing?'Pause construction':'Play construction')
    draw()
    if(visible&&playing) frameId=requestAnimationFrame(tick)
  }
  buttons.forEach((btn,i)=>btn.onclick=()=>{
    manual=null
    time=starts[i]+(playing?0:(i===2?.645:i===3?.28:.8)*(starts[i+1]-starts[i]))
    refresh()
  })
  choices.forEach(btn=>btn.onclick=()=>{selectDose(Number(btn.dataset.dose));refresh()})
  timeline.oninput=()=>{
    playing=false
    manual=null
    time=Math.min(duration-1,duration*timeline.value/1000)
    refresh()
    follow(false)
  }
  scrub.oninput=()=>{
    playing=false
    manual=Number(scrub.value)
    time=starts[3]+(starts[4]-starts[3])*(.55+.30*manual/100)
    refresh()
  }
  control.onclick=()=>{manual=null;playing=!playing;refresh()}
  selectDose(25)
  if(!playing)time=starts[2]+6500
  refresh()
  window.addEventListener('load',draw)
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting
    refresh()
  }).observe(flow)
})()
