(() => {
  const metrics = [
    ['PSNR (dB)', true], ['LPIPS', false], ['FID', false], ['Dice', true],
    ['Boundary IoU', true], ['EPE (nm)', false], ['CD error (nm)', false],
    ['Defect status F1', true], ['Defect type F1 · macro', true],
    ['Defect type F1 · micro', true], ['Turnaround time (s)', false]
  ]
  const picker = document.querySelector('#splitPicker')
  const short = ['PSNR','LPIPS','FID','Dice','B-IoU','EPE','CD','Status F1','Macro F1','Micro F1','TAT']
  const palette = ['#39745c','#a54769','#8061a5','#795132','#28688e','#a0710e','#348891','#c65b35']
  const colors = Object.fromEntries(Object.keys(fabScores.ID).map((m,i)=>[m,palette[i]]))
  const visible = new Set(['CNN','MFNO','SD-Adapter'])
  const radar = document.querySelector('#radar')
  const inspect = document.querySelector('#inspect')
  const legend = document.querySelector('#legend')
  const matrix = document.querySelector('#matrix')
  let split, names, columns, scores, ranks, metric = 6
  const arrow = i => metrics[i][1]?'↑':'↓'
  const label = i => metrics[i][0]+' '+arrow(i)

  const families=[
    ['Deterministic prediction','#39745c',['CNN','Transformer','LMLitho-adapted']],
    ['Neural operators','#28688e',['RFNO','MFNO']],
    ['Conditional generation','#b7552e',['Pix2Pix','SD-AdaIN','SD-Adapter']]
  ]
  const axes=['xAxis','yAxis'].map(id=>document.getElementById(id))
  const tradeSplit=document.querySelector('#tradeSplit')
  const plot=document.querySelector('#scatter')
  const roster=document.querySelector('#families')
  let xMetric=2,yMetric=6
  tradeSplit.replaceChildren(...Object.keys(fabScores).map(name=>new Option(name,name)))
  tradeSplit.value='Process-OOD'
  const groups=[
    ['Image fidelity',[0,1,2]],
    ['Local geometry',[3,4,5,6]],
    ['Defect detection',[7,8,9]]
  ]
  const detail=document.querySelector('#metricDetail')
  const toggleDetail=document.querySelector('#metricToggle')
  toggleDetail.onclick=()=>{
    detail.hidden=!detail.hidden
    toggleDetail.setAttribute('aria-expanded',String(!detail.hidden))
    toggleDetail.textContent=detail.hidden?'Explore individual metrics':'Hide individual metrics'
  }
  function drawSummary(){
    const {ranks,names}=splitData(tradeSplit.value)
    const takeaways={
      'ID':'Conditional generation has the best mean rank in all three categories.',
      'Mask-OOD':'On unseen layouts, conditional generation still leads in all three categories.',
      'Process-OOD':'Generative models lead on image fidelity, deterministic models on geometry, and neural operators on defect detection.',
      'Source-OOD':'With a new light source, generative models lead on image fidelity. Deterministic models lead on geometry and defect detection.'
    }
    document.querySelector('#familyFinding').textContent=takeaways[tradeSplit.value]
    document.querySelector('#familySummary').innerHTML=groups.map(([title,cols])=>{
      // Equal weight per model and metric. Use the same tie handling as the radar.
      const means=families.map(([,,members])=>{
        const values=members.flatMap(m=>cols.map(c=>ranks[m][c]))
        return values.reduce((a,b)=>a+b,0)/values.length
      })
      const best=Math.min(...means)
      return `<div class="rankGroup"><h4>${title}</h4><div class="rankMetrics">${cols.map(c=>short[c]).join(' · ')}</div>`+
        families.map(([family,color,members],i)=>{
          const pos=100*(means[i]-1)/(names.length-1)
          return `<div class="familyRank ${means[i]===best?'bestRank':''}" style="--family:${color};--pos:${pos}%" title="${members.join(', ')}"><span>${family}</span><i aria-hidden="true"></i><b>${means[i].toFixed(2)}</b></div>`
        }).join('')+'</div>'
    }).join('')
  }
  tradeSplit.onchange=()=>{drawSummary();drawTrade()}
  axes.forEach((input,i)=>input.onchange=()=>{
    const next=Number(input.value)
    if(i===0){if(next===yMetric)yMetric=xMetric;xMetric=next}
    else{if(next===xMetric)xMetric=yMetric;yMetric=next}
    drawTrade()
  })
  function drawTrade(){
    const split=tradeSplit.value
    const {scores,names,columns,ranks}=splitData(split)
    if(!columns.includes(xMetric)||!columns.includes(yMetric)){xMetric=2;yMetric=6}
    axes.forEach((input,i)=>{
      input.replaceChildren(...columns.map(c=>new Option(label(c),c)))
      input.value=i===0?xMetric:yMetric
    })
    const value=(m,c)=>parseFloat(scores[m][c])
    const display=(m,c)=>scores[m][c].split('±')[0]
    const svg=[]
    // Linear axes with a small margin around the observations.
    function scale(c,horizontal){
      const values=names.map(m=>value(m,c))
      const min=Math.min(...values),max=Math.max(...values)
      const pad=(max-min||1)*.12
      const lo=Math.max(0,min-pad),hi=max+pad
      const pos=t=>horizontal?72+t*480:348-t*290
      const rough=(hi-lo)/5
      const unit=10**Math.floor(Math.log10(rough))
      const step=unit*[1,1.5,2,2.5,3,4,5,6,8,10].find(n=>n*unit>=rough)
      for(let k=Math.ceil(lo/step);k*step<=hi;k++){
        const pt=pos((k*step-lo)/(hi-lo))
        const txt=Number((k*step).toPrecision(5))
        svg.push(horizontal?
          `<path d="M${pt} 58V348"/><text x="${pt}" y="372" text-anchor="middle">${txt}</text>`:
          `<path d="M72 ${pt}H552"/><text x="63" y="${pt+5}" text-anchor="end">${txt}</text>`)
      }
      return m=>pos((value(m,c)-lo)/(hi-lo))
    }
    const X=scale(xMetric,true),Y=scale(yMetric,false)
    const xBetter=metrics[xMetric][1],yBetter=metrics[yMetric][1]
    const corner=(yBetter?'upper':'lower')+' '+(xBetter?'right':'left')
    const items=names.map(m=>({m,x:X(m),y:Y(m),color:families.find(f=>f[2].includes(m))[1]}))
    const boxes=items.map(({x,y})=>[x-9,y-9,x+9,y+9])
    const points=[],tags=[]
    for(const {m,x,y,color} of items){
      const width=m.length*8.5+9
      let best=Infinity,tx,ty
      // Find a nearby open label position even when two models almost coincide.
      for(let b=60;b<=339;b+=6)for(let a=76;a+width<=550;a+=6){
        if(boxes.some(([l,t,r,d])=>a<r&&a+width>l&&b<d&&b+21>t))continue
        const dist=Math.hypot(Math.max(0,Math.abs(a+width/2-x)-width/2),b+10-y)+.08*Math.abs(a+width/2-x)
        if(dist<best){best=dist;tx=a;ty=b}
      }
      boxes.push([tx-3,ty-2,tx+width+3,ty+23])
      const info=m+' · '+label(xMetric)+' '+display(m,xMetric)+' · '+label(yMetric)+' '+display(m,yMetric)
      tags.push(`<g data-model="${m}"><path d="M${x} ${y}L${Math.max(tx,Math.min(x,tx+width))} ${ty+10}" stroke="${color}"/><rect x="${tx}" y="${ty}" width="${width}" height="21" fill="#fff" rx="3"/><text x="${tx+width/2}" y="${ty+16}" text-anchor="middle" fill="${color}">${m}</text></g>`)
      points.push(`<circle data-model="${m}" cx="${x}" cy="${y}" r="7" fill="${color}" stroke="white" stroke-width="1.6"><title>${info}</title></circle>`)
    }
    plot.innerHTML=`<svg viewBox="0 0 580 414" role="img" aria-label="${split}, ${label(xMetric)} versus ${label(yMetric)}. Better toward the ${corner}.">
      <g class="gridLines">${svg.join('')}</g>
      <text x="72" y="30">${label(yMetric)}</text><text x="552" y="30" text-anchor="end" fill="#526854">Better toward the ${corner}</text>
      <text x="312" y="404" text-anchor="middle">${label(xMetric)}</text>
      ${tags.join('')}${points.join('')}</svg>`
    roster.innerHTML=`<div class="tradeRow"><span>Model</span><span>${short[xMetric]} ${arrow(xMetric)}</span><span>${short[yMetric]} ${arrow(yMetric)}</span></div>`+
      families.map(([family,color,members])=>`<div style="--family:${color}"><h4>${family}</h4>`+
        members.filter(m=>names.includes(m)).map(m=>`<button class="tradeRow" data-model="${m}" aria-pressed="false"><span>${m}</span>`+
          [xMetric,yMetric].map(c=>`<span class="${ranks[m][c]===1?'winner':''}" title="${scores[m][c]}">${display(m,c)}</span>`).join('')+'</button>').join('')+'</div>').join('')
    function highlight(model){
      plot.querySelectorAll('[data-model]').forEach(el=>el.style.opacity=!model||el.dataset.model===model?1:.18)
      roster.querySelectorAll('button').forEach(btn=>btn.setAttribute('aria-pressed',btn.dataset.model===model))
    }
    for(const el of [...plot.querySelectorAll('[data-model]'),...roster.querySelectorAll('button')]){
      el.onclick=()=>{
        const active=roster.querySelector('[aria-pressed=true]')
        highlight(active?.dataset.model===el.dataset.model?null:el.dataset.model)
      }
    }
    const leaders=c=>names.filter(m=>ranks[m][c]===1).join(' and ')
    const a=leaders(xMetric),b=leaders(yMetric)
    const insight=document.querySelector('#insight')
    if(xMetric===2 && yMetric===6 && names.includes(a) && names.includes(b) && a!==b){
      insight.textContent=`${a} has the lowest FID (${display(a,2)}). ${b} has the smallest linewidth error (${display(b,6)} nm vs. ${display(a,6)} nm for ${a}).`
    }else{
      const best=c=>(metrics[c][1]?'Highest ':'Lowest ')+metrics[c][0]
      insight.textContent=a===b?
        `${best(xMetric)} and ${best(yMetric).toLowerCase()} both go to ${a}.`:
        `${best(xMetric)} — ${a}. ${best(yMetric)} — ${b}.`
    }
  }

  function drawRadar() {
    const n=names.length
    const selected=names.filter(m=>visible.has(m))
    const point=(i,r)=>{
      const angle=2*Math.PI*i/columns.length
      return [300+r*Math.sin(angle),236-r*Math.cos(angle)]
    }
    const polygon = radius=>columns.map((c,i)=>point(i,radius(c))).join(' ')
    const ring = i=>polygon(()=>i*184/n)
    const svg=[]
    for(let r=n;r>0;r--){
      svg.push(`<polygon points="${ring(r)}" fill="${r%2?'#fff':'#f9f7f1'}" stroke="#e0dcd3"/>`)
    }
    columns.forEach((c,i)=>{
      const [x,y]=point(i,184)
      svg.push(`<path d="M300 236 L${x} ${y}" stroke="#d6d2ca"/>`)
    })
    for(const model of selected){
      const loc=c=>184*(n+1-ranks[model][c])/n
      const paint=colors[model]
      svg.push(`<polygon points="${polygon(loc)}" fill="${paint}" fill-opacity=".07" stroke="${paint}" stroke-width="2.8" stroke-linejoin="round"/>`)
      columns.forEach((c,i)=>{
        const [x,y]=point(i,loc(c))
        svg.push(`<circle cx="${x}" cy="${y}" r="4.6" fill="${paint}" stroke="white" stroke-width="1.2"><title>${model} · ${label(c)} · ${scores[model][c]}</title></circle>`)
      })
    }
    columns.forEach((c,i)=>{
      const [x,y]=point(i,212)
      const anchor=Math.abs(x-300)<40?'middle':x>300?'start':'end'
      svg.push(`<text data-col="${c}" x="${x}" y="${y+6}" text-anchor="${anchor}" fill="${metric===c?'#486754':'#423e38'}">${short[c]} ${arrow(c)}<title>${label(c)}</title></text>`)
    })
    radar.innerHTML=`<svg role="img" aria-label="${split} ranks for ${selected.join(', ')}. Exact values below." viewBox="-12 0 624 472">${svg.join('')}</svg>`
    for(const btn of legend.children){
      const model=btn.dataset.name
      btn.setAttribute('aria-pressed',visible.has(model))
      btn.disabled=selected.length===1&&visible.has(model)
      btn.querySelector('strong').textContent=scores[model][metric].replace('±',' ± ')
    }
  }

  function drawBars() {
    const maxima=columns.map(c=>Math.max(...names.map(m=>parseFloat(scores[m][c]))))
    const headings=columns.map(c=>`<th scope="col"><button data-col="${c}" title="${label(c)}">${short[c]} ${arrow(c)}</button></th>`).join('')
    matrix.innerHTML='<table><thead><tr><th>Model</th>'+headings+'</tr></thead><tbody>'+
      names.map(m=>'<tr><th scope="row">'+m+'</th>'+columns.map((c,i)=>{
        const v=parseFloat(scores[m][c])
        const info=m+' · '+label(c)+' · '+scores[m][c]
        return `<td class="${ranks[m][c]===1?'leader':''}" data-col="${c}" title="${info}" aria-label="${info}"><div><i style="width:${100*v/maxima[i]}%"></i></div></td>`
      }).join('')+'</tr>').join('')+'</tbody></table>'
  }

  function splitData(name) {
    const scores=fabScores[name]
    const names=Object.keys(scores)
    const columns=metrics.map((_,i)=>i).filter(i=>scores[names[0]][i]!=null)
    // Rank against the complete split so hiding a series never moves the others.
    const ranks={}
    for(const m of names){
      ranks[m]={}
      for(const c of columns){
        const direction=metrics[c][1]?1:-1
        ranks[m][c]=1+names.filter(other=>direction*(parseFloat(scores[other][c])-parseFloat(scores[m][c]))>0).length
      }
    }
    return {scores,names,columns,ranks}
  }

  function selectDataset(name) {
    split=name
    ;({scores,names,columns,ranks}=splitData(name))
    if(!names.some(m=>visible.has(m)))visible.add(names[0])
    if(!columns.includes(metric))metric=6
    for(const btn of picker.children)btn.setAttribute('aria-pressed',btn.textContent===name)
    inspect.replaceChildren(...columns.map(c=>new Option(label(c),c)))
    inspect.value=metric
    legend.replaceChildren(...names.map(m=>{
      const btn=document.createElement('button')
      btn.style.setProperty('--paint',colors[m])
      btn.dataset.name=m
      btn.innerHTML='<span>'+m+'</span><strong></strong>'
      btn.onclick=()=>{
        if(visible.has(m))visible.delete(m)
        else visible.add(m)
        drawRadar()
      }
      return btn
    }))
    drawRadar()
    drawBars()
    const note = columns.includes(10) ? 'Table 3 · ID and Mask-OOD results. TAT is measured in seconds per sample.'
      : 'Table 4 · ± values are bootstrap 95% confidence interval half-widths.'
    document.querySelector('.chartNote').textContent=note+' CD and EPE are in nm. PSNR is in dB. Macro and micro F1 refer to defect types.'
  }

  inspect.onchange=()=>{metric=Number(inspect.value);drawRadar()}
  radar.onclick=matrix.onclick=e=>{
    const target=e.target.closest('[data-col]')
    if(!target)return
    inspect.value=target.dataset.col
    inspect.onchange()
  }
  Object.keys(fabScores).forEach(name=>{
    const btn=document.createElement('button')
    btn.textContent=name
    btn.onclick=()=>selectDataset(name)
    picker.append(btn)
  })
  const views = [...document.querySelectorAll('.scopeRow')]
  const models = [['Target','LMLitho','RFNO'],['Target','Transformer','LMLitho']]
  views.forEach((view,i)=>{
    view.querySelector('.scopeImages').innerHTML=models[i].map((name,j)=>
      `<figure><div><img src="assets/evaluation/${i}-${j}.png" alt="${name} contour and CD gauge"></div><figcaption>${name}</figcaption></figure>`
    ).join('')
  })
  document.querySelectorAll('[data-find]').forEach(link=>{
    link.onclick=()=>{
      metric=Number(link.dataset.metric)
      visible.clear()
      const models=link.dataset.find==='Process-OOD'?['MFNO','SD-Adapter']
        :link.dataset.find==='Source-OOD'?['CNN','SD-Adapter','Pix2Pix']:['Pix2Pix','SD-Adapter']
      models.forEach(m=>visible.add(m))
      selectDataset(link.dataset.find)
    }
  })
  drawSummary()
  drawTrade()
  selectDataset('Process-OOD')
})()

// Small comparisons use the same table entries as the interactive charts.
;(() => {
  const value = (split, model, col) => parseFloat(fabScores[split][model][col])
  const bestF1 = split => Math.max(...Object.values(fabScores[split]).map(row => parseFloat(row[8])))
  const cards=document.querySelectorAll('.findingData')
  function chart(target,title,rows,max,precision=2){
    const figure=document.createElement('figure')
    figure.className='miniBars'
    figure.innerHTML='<figcaption>'+title+'</figcaption>'+rows.map(([name,score])=>
      `<div><span>${name}</span><i><em style="width:${100*score/max}%"></em></i><b>${score.toFixed(precision)}</b></div>`
    ).join('')
    target.insertBefore(figure,target.querySelector('a'))
  }
  chart(cards[0],'Mean CD error (nm) ↓',['SD-Adapter','MFNO'].map(m=>
    [m+' · Dice '+value('Process-OOD',m,3).toFixed(3),value('Process-OOD',m,6)]),60)
  for(const [col,title,max] of [[5,'Edge placement error (nm) ↓',2.2],[6,'Mean CD error (nm) ↓',30]]){
    chart(document.querySelector('.widthChart'),title,['SD-Adapter','Pix2Pix'].map(m=>
      [m,value('Mask-OOD',m,col)]),max)
  }
  chart(cards[2],'Best defect-type macro F1 ↑',['ID','Process-OOD','Source-OOD'].map(k=>[k,bestF1(k)]),1,3)
})()

;(() => {
  const control=document.querySelector('#measurePlay')
  const metrics=document.querySelector('.metrics')
  let playing=!matchMedia('(prefers-reduced-motion: reduce)').matches
  function update(){
    metrics.classList.toggle('paused',!playing)
    control.setAttribute('aria-pressed',playing)
    control.textContent=playing?'Pause animation':'Play animation'
  }
  control.onclick=()=>{playing=!playing;update()}
  update()
})()
