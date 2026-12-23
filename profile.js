// Orthographic volume rendering. The sidewall between the two stored slices is illustrative.
function createProfile(canvas) {
  const ctx=canvas.getContext('2d')
  const textures={}
  let last=''
  for(const dose of [25,19]){
    textures[dose]={}
    for(const key of ['volume','resist_top','resist_down','mask']){
      const img=new Image()
      img.src='assets/construction/cell10004/'+key+(key==='mask'?'':dose)+'.png?v=21'
      textures[dose][key]=img
    }
  }
  const clamp=x=>Math.max(0,Math.min(1,x))
  const ease=x=>clamp(x)**2*(3-2*clamp(x))
  const steps=['Resist coating','DUV exposure','Post-exposure bake','Development','3D resist','Top-down view']
  const dots=Array.from({length:64},(_,i)=>[(i*197)%480+16,(i*113+17)%470+21])
  function render(dose,t){
    const tex=textures[dose]
    const stage=t<.14?0:t<.32?1:t<.46?2:t<.64?3:t<.86?4:5
    const id=dose+':'+Math.round(t*270)
    if(id===last || !Object.values(tex).every(im=>im.naturalWidth))return steps[stage]
    last=id
    const turn=ease((t-.65)/.26)
    const flat=ease((t-.87)/.08)
    const tilt=(1-turn)*1.01, yaw=(1-turn)*(.49-.24*t)
    const scale=.69+.31*turn
    const film=76*ease(t/.12)
    const remaining=1-ease((t-.46)/.16)
    const color=ease((t-.31)/.09)
    ctx.resetTransform()
    ctx.clearRect(0,0,512,512)
    ctx.globalAlpha=1
    // Project wafer coordinates (x,y,z) onto the camera's horizontal and vertical axes.
    function plane(z) {
      ctx.resetTransform()
      ctx.translate(256,256+(1-turn)*47-z*scale*Math.sin(tilt))
      ctx.scale(scale,scale*Math.cos(tilt))
      ctx.rotate(yaw)
      ctx.translate(-256,-256)
    }
    if(flat<1){
      ctx.globalAlpha=1-flat
      for(let z=-28;z<=0;z+=2){
        plane(z)
        ctx.fillStyle=z===0?'#ede5d5':'#a3957d'
        ctx.fillRect(0,0,512,512)
      }
      plane(0)
      ctx.strokeStyle='#c5bba8'
      ctx.lineWidth=2
      ctx.strokeRect(0,0,512,512)
      if(remaining>0){
        for(let z=1;z<film*remaining;z+=2){
          plane(z)
          ctx.fillStyle=color>.5?'#b76a44':'#50789e'
          ctx.fillRect(0,0,512,512)
        }
        plane(film*remaining)
        ctx.fillStyle=`rgb(${147+75*color},${190-39*color},${228-118*color})`
        ctx.fillRect(0,0,512,512)
        ctx.globalAlpha=.94
        ctx.fillStyle='#393d60'
        for(const [x,y] of dots){
          ctx.beginPath()
          ctx.arc(x,y,5,0,Math.PI*2)
          ctx.fill()
        }
        ctx.globalAlpha=1
      }
      if(t>=.46){
        // Composite back to front along the vertical axis, preserving occlusion.
        ctx.globalAlpha=1-flat
        for(let i=Math.floor(63*remaining);i<64;i++){
          plane(i*film/63)
          ctx.drawImage(tex.volume,(i%8)*256,Math.floor(i/8)*256,256,256,0,0,512,512)
        }
      }
      if(stage===1){
        const power=Math.sin(Math.PI*(t-.14)/.18)
        plane(229)
        ctx.globalAlpha=power
        ctx.drawImage(tex.mask,0,0)
        // Project parallel DUV rays along the wafer normal.
        ctx.resetTransform()
        ctx.globalAlpha=power*.95
        ctx.strokeStyle='#ad9aff'
        ctx.lineWidth=5
        ctx.setLineDash([14,10])
        ctx.lineDashOffset=-t*900
        for(const x of [80,148,248,360,450]){
          plane(229)
          const pt=ctx.getTransform().transformPoint({x,y:228})
          ctx.resetTransform()
          ctx.beginPath()
          ctx.moveTo(pt.x,pt.y-80)
          ctx.lineTo(pt.x,pt.y+(229-film)*scale*Math.sin(tilt))
          ctx.stroke()
        }
        ctx.setLineDash([])
      }
      if(stage===2){
        ctx.globalAlpha=Math.sin(Math.PI*(t-.32)/.14)
        ctx.strokeStyle='#ffba72'
        ctx.lineWidth=6
        ctx.resetTransform()
        for(let x=156;x<=356;x+=50){
          const y=142+9*Math.sin(t*89)
          ctx.beginPath()
          ctx.moveTo(x,y)
          ctx.bezierCurveTo(x-30,y-35,x+30,y-42,x,y-78)
          ctx.stroke()
        }
      }
    }
    if(flat>0){
      ctx.resetTransform()
      ctx.globalAlpha=flat
      ctx.drawImage(tex.resist_down,0,0)
      ctx.drawImage(tex.resist_top,0,0)
      ctx.globalAlpha=1
    }
    return steps[stage]
  }
  return render
}
