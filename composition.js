(() => {
  const root=document.querySelector('#splitGallery')
  const map=root.querySelector('#splitMap')
  const ring=root.querySelector('#splitRing')
  const dialog=document.querySelector('#caseZoom')
  const cycle=root.querySelector('#cycleCases')
  const splits=[
    ['ID',98851,'id','#cbb9a6','#efe6da','TestPattern','The reference split covers 111 test patterns on a 9 × 11 focus–dose grid under nine quadrupole sources.'],
    ['Mask-OOD',445500,'metal','#d6ddd0','#e0eadc','MetalSet','The same process grid is applied to 500 unseen MetalSet layouts from LithoBench.'],
    ['Process-OOD',1887,'process','#e3a483','#f6e2d5','Extreme settings','At +25 nm defocus, both doses exceed the 40 mJ/cm² training limit. At 25 mJ/cm², only the two endpoints (±60 nm) fall outside the training range of −28 to +28 nm.'],
    ['Source-OOD',1110,'source','#deb14c','#f6e8be','Illumination','Compare quadrupole and quasar illumination on the reference mask at 0 nm defocus and 25 mJ/cm².']
  ]
  const total=splits.reduce((sum,row)=>sum+row[1],0)
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  const steps=document.querySelector('#splitSteps')
  const info=document.querySelector('#splitExplanation')
  const panels=[], sectors=[]
  const intervals=[3200,3200,4500,4600]
  let current=0, stage=0, playing=!reduced, inView=false, ready=false
  let elapsed=0,last=0,frame,version=0
  const point=(r,a)=>[200+r*Math.cos(a*Math.PI/180),235+r*Math.sin(a*Math.PI/180)]
  function wedge(a,b){
    const big=b-a>180?1:0
    return `M${point(175,a)} A175 175 0 ${big} 1 ${point(175,b)} L${point(107,b)} A107 107 0 ${big} 0 ${point(107,a)} Z`
  }
  // Figure 1(b) uses a conceptual ring, not an area encoding of sample counts.
  const shapes=[
    '<circle cx="200" cy="235" r="98"/><text x="200" y="208" class="ringMain">TestPattern</text><text x="200" y="239">ID</text><text x="200" y="267" class="ringSub">In-distribution</text><text x="200" y="294" class="ringSub">111 masks</text>',
    `<path d="${wedge(-98,131)}"/><text x="311" y="314">Mask</text><text x="311" y="334">OOD</text>`,
    `<path d="${wedge(134,216)}"/><text x="60" y="235" class="ringSmall">Process</text><text x="60" y="254">OOD</text>`,
    `<path d="${wedge(219,259)}"/><text x="129" y="109" class="ringSmall">Source</text><text x="129" y="129">OOD</text>`
  ]
  const connectors=[
    'M200 133 V34 H392','M330 359 H392','M33 298 H8','M60 130 H8'
  ]
  ring.innerHTML='<defs><marker id="splitArrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#736755"/></marker></defs>'
  splits.forEach(([name,count,key,hue,paper,subtitle],i)=>{
    const sector=document.createElementNS('http://www.w3.org/2000/svg','g')
    sector.setAttribute('fill',hue)
    sector.setAttribute('role','button')
    sector.setAttribute('aria-label',name)
    sector.setAttribute('tabindex','0')
    sector.innerHTML=`<path class="connector" d="${connectors[i]}" fill="none" stroke="#736755" stroke-width="3" marker-end="url(#splitArrow)"/>${shapes[i]}`
    sector.onclick=()=>seek(i)
    sector.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();seek(i)}}
    ring.append(sector)
    sectors.push(sector)
    const tab=document.createElement('button')
    tab.innerHTML=`<span>0${i+1}</span> ${name}`
    tab.style.setProperty('--inkFill',hue)
    tab.style.setProperty('--paper',paper)
    tab.onclick=()=>seek(i)
    steps.append(tab)
    const panel=document.createElement('div')
    panel.className='splitPanel'
    panel.dataset.split=key
    panel.style.setProperty('--paper',paper)
    panel.style.setProperty('--inkFill',hue)
    panel.innerHTML=`<div class="splitName"><strong>${subtitle}</strong><small>${count.toLocaleString('en-US')} · ${(100*count/total).toFixed(2)}%</small></div><div class="sheet"></div>`
    map.append(panel)
    panels.push(panel)
  })

  function sample(mask,suffix,caption,settings,withMask=false){
    const button=document.createElement('button')
    button.className='miniCase'
    button.title='Enlarge '+caption
    const files=[mask+'.png',mask+'-'+suffix+'.webp']
    const makeImg=(file,index)=>{
      const img=new Image()
      img.alt=index?'Generated SEM':'Mask'
      img.src='assets/examples/'+file
      return img
    }
    if(withMask)button.append(makeImg(files[0],0))
    button.append(makeImg(files[1],1))
    const text=document.createElement('span')
    text.textContent=caption
    button.append(text)
    button.onclick=()=>{
      document.querySelector('#zoomName').textContent=mask+' · '+caption
      document.querySelector('#zoomDetail').textContent='Input mask and generated SEM · '+settings
      const pair=document.createElement('div')
      pair.className='casePair'
      pair.append(...files.map(makeImg))
      document.querySelector('#zoomMedia').replaceChildren(pair)
      dialog.showModal()
      sync()
    }
    return button
  }
  function sheet(type,content){
    const node=document.createElement('div')
    node.className=type
    node.append(...content)
    return node
  }
  function caption(text){
    const node=document.createElement('div')
    node.className='sweepLabel'
    node.textContent=text
    return node
  }
  async function loadCase(index){
    const ticket=++version
    ready=false
    sync()
    const [name,test,metal]=splitCases[index]
    const settings='Quadrupole · 0 nm · 25 mJ/cm²'
    const trio=[0,1,2].map(n=>splitCases[(index+n)%splitCases.length])
    const row=type=>sheet('maskSet',trio.map(([label,id,m],j)=>
      sample(type==='id'?id:m,type,type==='id'?(j===0?'Reference':label):m,settings,true)))
    const focus=(key,title)=>sample(test,key,title,'Quadrupole · '+title+' · 25 mJ/cm²')
    const dose=(key,d)=>sample(test,key,d+' mJ/cm²','Quadrupole · +25 nm · '+d+' mJ/cm²')
    const source=sheet('illumination',[
      sample(test,'id','Quadrupole',settings),sample(test,'source','Quasar','Quasar · 0 nm · 25 mJ/cm²')
    ])
    const pupils=document.createElement('div')
    pupils.className='pupils'
    pupils.innerHTML='<img src="assets/construction/0.17.png" alt=""><img src="assets/construction/quasarSource.png" alt=""><span>→</span>'
    source.firstChild.after(pupils)
    const layouts=[row('id'),row('metal'),sheet('processExamples',[
      caption('Exposure dose'),sheet('highDose',[dose('low',41),dose('high',45)]),
      caption('Defocus'),sheet('defocusRow',[focus('minus60','−60 nm'),focus('minus28','−28 nm'),focus('id','0 nm'),focus('plus28','+28 nm'),focus('process','+60 nm')])
    ]),source]
    await Promise.all(layouts.flatMap(node=>Array.from(node.querySelectorAll('img'),im=>im.decode())))
    if(ticket!==version)return
    current=index
    document.querySelector('#caseTitle').textContent=name+' / '+metal
    document.querySelector('#caseIndex').textContent=(index+1)+' of '+splitCases.length
    panels.forEach((panel,i)=>panel.querySelector('.sheet').replaceChildren(layouts[i]))
    ready=true
    reveal(reduced&&!playing?3:0)
    sync()
  }

  function reveal(i){
    stage=i
    elapsed=0
    steps.style.setProperty('--time','0%')
    root.dataset.phase=splits[i][2]
    splits.forEach((_,j)=>{
      steps.children[j].setAttribute('aria-pressed',i===j)
      for(const node of [sectors[j],panels[j]]){
        node.classList.toggle('shown',j<=i)
        node.classList.toggle('active',j===i)
      }
    })
    info.firstElementChild.textContent=splits[i][0]
    info.lastElementChild.textContent=splits[i][6]
    info.style.borderColor=splits[i][3]
  }
  function tick(now){
    if(last)elapsed+=Math.min(now-last,150)
    last=now
    if(elapsed>=intervals[stage]){
      if(stage===3){loadCase((current+1)%splitCases.length);return}
      reveal(stage+1)
    }
    steps.style.setProperty('--time',100*elapsed/intervals[stage]+'%')
    frame=requestAnimationFrame(tick)
  }
  function sync(){
    cancelAnimationFrame(frame)
    last=0
    cycle.textContent=playing?'Pause':'Play'
    const active=ready && playing && inView && !dialog.open && !document.hidden
    root.classList.toggle('running',active)
    if(active)frame=requestAnimationFrame(tick)
  }
  function seek(i){
    playing=false
    reveal(i)
    sync()
  }
  function change(delta){
    loadCase((current+delta+splitCases.length)%splitCases.length)
  }
  document.querySelector('#prevCase').onclick=()=>change(-1)
  document.querySelector('#nextCase').onclick=()=>change(1)
  document.querySelector('#randomCase').onclick=()=>change(1+Math.floor(Math.random()*(splitCases.length-1)))
  cycle.onclick=()=>{playing=!playing;sync()}
  document.querySelector('#closeCase').onclick=()=>dialog.close()
  dialog.onclose=sync
  dialog.onclick=e=>{if(e.target===dialog)dialog.close()}
  document.addEventListener('visibilitychange',sync)
  new IntersectionObserver(([entry])=>{
    inView=entry.isIntersecting
    sync()
  },{threshold:.25}).observe(map)
  loadCase(0)
})()
