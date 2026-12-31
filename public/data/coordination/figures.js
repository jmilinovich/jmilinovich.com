// This file only reads the public, answer-free export. Interaction never calls a model.
const number = x => x.toFixed(1)
const pct = x => number(100*x/192)+'%'
const signed = x => (x>0?'+':'')+x
const sum = xs => xs.reduce((a,b)=>a+b,0)
const motion = () => !matchMedia('(prefers-reduced-motion: reduce)').matches
const options = (label, values) => `<div class="cb-options" role="group" aria-label="${label}">${values.map((v,i)=>`<button type="button" aria-pressed="${!i}">${v}</button>`).join('')}</div>`
function connect(root, fn) {
  const buttons = [...root.querySelectorAll('button')]
  buttons.forEach((button,i) => button.onclick = () => {
    buttons.forEach(b=>b.setAttribute('aria-pressed',String(b===button)))
    fn(i)
  })
}
const legend = pairs => `<div class="cb-legend">${pairs.map(([cls,txt])=>`<span><i class="cb-tile ${cls}"></i>${txt}</span>`).join('')}</div>`
const note = (name, value) => `<span class="cb-kicker">${name}</span> <b>${value}</b>`

function repeat(el, data) {
  const rows = data.outcomes
  const a = rows.sol_board
  const correct = s => [...s].filter(v=>v==='1').length
  el.innerHTML = `<div class="cb-flex"><span class="cb-heading">The same 192 deliveries</span>
    <span class="cb-kicker">GPT-6.2 Sol · With notes</span></div>
    <div class="cb-routes" role="img" aria-label="First sample. 127 of 192 correct.">
    ${Array.from({length:4},(_,i)=>`<div class="cb-route"><div class="cb-flex">Route 0${i+1}<b>${correct(a.slice(i*48,i*48+48))} / 48</b></div>
    ${[...a.slice(i*48,i*48+48)].map(v=>`<i class="cb-tile ${v==='1'?'pass':''}"></i>`).join('')}</div>`).join('')}</div>
    <div class="cb-key">${legend([['pass','Passed on run one'],['','Missed on run one']])}</div>
    <div class="cb-result"><label class="cb-guess" for="cb-estimate">Your guess</label><input type="range" min="0" max="192" value="48" id="cb-estimate"><output for="cb-estimate">48</output><button class="cb-go" type="button">Reveal changes →</button></div>
    <div class="cb-alts"></div>`
  const fig = el.querySelector('.cb-routes')
  const estimate = el.querySelector('input')
  const result = el.querySelector('.cb-result')
  const alt = el.querySelector('.cb-alts')
  estimate.oninput = () => el.querySelector('output').value = estimate.value
  let guess = null
  estimate.addEventListener('input',()=>guess=estimate.value)
  function draw(index) {
    const [b, label, key] = [
      [rows['sol-repeat_board'],'Sol vs. repeat · With notes','sol/sol-repeat/board'],
      [rows['sol-repeat_private'],'Sol vs. repeat · Private','sol/sol-repeat/private'],
      [rows.astra_board,'Sol vs. Astra · With notes','sol/astra/board'],
      [rows.astra_private,'Sol vs. Astra · Private','sol/astra/private']
    ][index]
    const from = index%2 ? rows.sol_private : a
    const metrics = data.comparisons[key]
    el.querySelector('.cb-kicker').textContent=label
    const names = {'11':'Passed both','00':'Missed both','01':'Second only','10':'First only'}
    fig.setAttribute('aria-label',label+'. '+metrics.changes+' changed. '+metrics.first+' first only, '+metrics.second+' second only.')
    fig.querySelectorAll('.cb-route b').forEach((item,i)=>{
      item.textContent=correct(from.slice(i*48,i*48+48))+' → '+correct(b.slice(i*48,i*48+48))
    })
    fig.querySelectorAll('i').forEach((item,i)=>{
      const pair=from[i]+b[i]
      item.className='cb-tile '+({'11':'both','00':'','01':'gain','10':'loss'}[pair])
      item.title=`Route ${1+Math.floor(i/48)}, worker ${1+Math.floor(i%48/12)}, slot ${i%12+1} · ${names[pair]}`
      if (motion() && pair[0]!==pair[1]) item.animate([{transform:'scale(.25) rotate(45deg)'},{transform:'none'}],{delay:18*(i%12)+30*Math.floor(i/48),duration:400})
    })
    el.querySelector('.cb-key').innerHTML = legend([['both',metrics.both+' both'],['loss',metrics.first+' first only'],['gain',metrics.second+' second only'],['',metrics.neither+' neither']])
    result.setAttribute('aria-live','polite')
    result.innerHTML = `<span class="cb-num">${metrics.changes}</span><div class="cb-callout">${index===0 && guess!==null?'You guessed '+guess+'. ':''}${metrics.changes} changed. The totals went from ${correct(from)} to ${correct(b)}. Shuffling the second result inside each worker’s queue gives ${number(metrics.shuffledQueue)} changes on average.</div>`
  }
  el.querySelector('.cb-go').onclick=()=>{
    alt.innerHTML=options('Compare outcomes',['Sol with notes','Sol private','Astra with notes','Astra private'])
    alt.style.marginTop='1.3rem'
    connect(alt,draw)
    draw(0)
    alt.querySelector('button').focus({preventScroll:true})
  }
}

function fork(el) {
  el.innerHTML=`<div class="cb-flex"><span class="cb-heading">Follow one dispatcher</span><span class="cb-kicker">Choose a worker ↓</span></div>
    <div class="cb-fork-labels" role="group" aria-label="Choose a worker">${['A','B','C','D'].map((n,i)=>`<button type="button" aria-pressed="${!i}">${n}</button>`).join('')}</div>
    <div class="cb-wires"></div><div class="cb-fork-bottom"><div><b>Private</b>One memo · own post</div><div><b>With notes</b>Same, plus three posts</div></div>
    <div class="cb-result cb-callout" aria-live="polite"></div>`
  const draw=i=>{
    const names=['A','B','C','D']
    const width = Math.max(320,el.offsetWidth)
    const x=j=>width*(2*j+1)/8
    const y=width<520?155:187
    const end=j=>(2*j+1)*width/4
    let lines='',nodes=''
    for (let j=0;j<4;j++) {
      const selected=i===j
      const sx=x(j)
      nodes+=`<g transform="translate(${sx} 37)"><rect x="-25" y="-19" width="50" height="38" rx="2" fill="var(--paper)" stroke="${selected?'var(--sig)':'var(--soft)'}"/>
        <path d="M-16 -8h31M-16 0h22M-16 8h27" fill="none" stroke="${selected?'var(--sig)':'var(--muted)'}" stroke-width="1.4"/></g>`
      for (let k of (selected?[0,1]:[1])) {
        const tx=end(k)+(selected?0:((j<i?j:j-1)-1)*width*.09+((j<i?j:j-1)>0?width*.048:0))
        lines+=`<path d="M${sx} 56 C${sx} ${y*.64},${tx} ${y*.55},${tx} ${y-26}" fill="none" ${selected?'stroke="var(--ink)" stroke-width="1.6"':'class="flow"'}/><circle cx="${tx}" cy="${y-26}" r="3" fill="${selected?'var(--ink)':'var(--sig)'}"/>`
      }
    }
    for(const k of [0,1]) for(let p=0;p<12;p++) nodes+=`<rect x="${end(k)+(p-6)*Math.min(13,width*.031)}" y="${y-11}" width="${Math.min(10,width*.024)}" height="9" fill="var(--ink)"/>`
    el.querySelector('.cb-wires').innerHTML=`<svg viewBox="0 0 ${width} ${y}" role="img" aria-label="One copy gets the worker’s own handoff. Three additional posts flow to the second copy.">${lines}${nodes}</svg>`
    el.querySelector('.cb-result').textContent=`${names[i]} keeps the same twelve deliveries in both copies. The green paths carry posts from ${names.filter((n,j)=>j!==i).join(', ').replace(/, ([A-D])$/, ' and $1')}. Their private memos stay with them.`
  }
  let current=0
  connect(el.querySelector('.cb-fork-labels'),i=>draw(current=i))
  draw(0)
  watchWidth(el,()=>draw(current))
}
function watchWidth(el,fn){
  let w=el.offsetWidth
  const observer=new ResizeObserver(()=>{if(w!==el.offsetWidth && el.isConnected) {w=el.offsetWidth;fn()}})
  observer.observe(el)
  document.addEventListener('astro:before-swap',()=>observer.disconnect(),{once:true})
}

function rank(el,{models}) {
  el.innerHTML=`<div class="cb-flex">${options('Access to notes',['Private','With notes'])}${options('View',['Ranking','Cost frontier'])}</div>
    <div class="cb-stage"></div><div class="cb-axis" aria-live="polite"></div>`
  const stage = el.querySelector('.cb-stage')
  let mode='private',view=0,selected='deepseek-flash'
  function draw(){
    const score = m=>mode==='private'?m.baseline:m.visible
    const price=m=>m[mode+'Price']
    const best=m=>m[mode+'Frontier']
    const items = [...models].sort((a,b)=>score(b)-score(a)||price(a)-price(b))
    const message=items.filter(best).map(m=>m.name).join(' · ')
    el.querySelector('.cb-axis').innerHTML=`<span class="cb-green">On the frontier</span> &nbsp; ${message}<br>${view?'Cost axis is logarithmic. Each point is one system.':'Ties are ordered by cost. Dagger (†) means no peer posts reached a worker.'}`
    if(!view){
      const last=new Map([...stage.querySelectorAll('[data-system]')].map(r=>[r.dataset.system,r.getBoundingClientRect().top]))
      stage.innerHTML=`<div class="cb-rank"><div class="cb-rankrow cb-kicker"><span>System</span><span>Accuracy</span><span>%</span><span>$/100</span></div>
        ${items.map(m=>`<div class="cb-rankrow ${best(m)?'cb-efficient':''}" data-system="${m.id}"><span>${m.name}${!m.readers?' †':''}</span>
        <div class="cb-dots"><i style="width:${pct(score(m))}"></i></div><b>${number(100*score(m)/192)}</b><span class="cb-price">${price(m).toFixed(3)}</span></div>`).join('')}</div>`
      if(motion()) for(const r of stage.querySelectorAll('[data-system]')){
        if(!last.has(r.dataset.system))continue
        const offset=last.get(r.dataset.system)-r.getBoundingClientRect().top
        if(offset)r.animate([{transform:`translateY(${offset}px)`,opacity:.3},{transform:'none',opacity:1}],{duration:550,easing:'ease-out'})
      }
      return
    }
    const w=Math.max(el.offsetWidth,280),h=w<520?295:330
    const x=v=>44+Math.log(v/.15)/Math.log(12/.15)*(w-62),y=v=>h-36-v/100*(h-68)
    let marks=''
    for(let v of [0,25,50,75,100])marks+=`<path d="M44 ${y(v)}H${w-10}" stroke="var(--hairline)"/><text x="36" y="${y(v)+4}" text-anchor="end">${v}%</text>`
    for(let v of [.2,.5,1,2,5,10])marks+=`<text x="${x(v)}" y="${h-8}" text-anchor="middle">$${v}</text>`
    const efficient=items.filter(best).reverse()
    marks+=`<polyline fill="none" stroke="var(--sig)" stroke-width="1.5" points="${efficient.map(m=>x(price(m))+','+y(score(m)*100/192)).join(' ')}"/>`
    for(const m of items){
      const px=x(price(m)),py=y(score(m)*100/192)
      marks+=`<circle data-point="${m.id}" cx="${px}" cy="${py}" r="4.5" fill="${best(m)?'var(--sig)':'var(--ink)'}" stroke="var(--paper)" stroke-width="1.5"><title>${m.name} · ${pct(score(m))} · $${price(m).toFixed(3)}</title></circle>`
      if(best(m)){
        const flash=m.id==='deepseek-flash',opus=m.id==='opus'
        marks+=`<text class="bright" x="${px+(flash?0:opus?7:-7)}" y="${py+(flash?18:-9)}" text-anchor="${!flash&&!opus?'end':'start'}">${flash?'Flash':opus?'Opus':'Sonnet'}</text>`
      }
    }
    stage.innerHTML=`<div class="cb-kicker">Accuracy by cost per 100 deliveries</div><svg role="img" aria-label="Cost and accuracy of the 14 models, with three frontier systems highlighted" viewBox="0 0 ${w} ${h}">${marks}</svg>
      <div class="cb-flex" style="margin:1rem 0"><select aria-label="Inspect a point">${items.map(m=>`<option value="${m.id}">${m.name}</option>`).join('')}</select><span class="cb-spot"></span></div>`
    const select=stage.querySelector('select')
    function inspect(id){
      const m=items.find(m=>m.id===id)
      selected=id
      select.value=id
      stage.querySelector('.cb-spot').textContent=`${score(m)}/192 · ${pct(score(m))} · $${price(m).toFixed(3)}/100`
      for(const point of stage.querySelectorAll('circle'))point.setAttribute('r',point.dataset.point===id?7.5:4.5)
    }
    for(const point of stage.querySelectorAll('circle')) point.onpointerenter=point.onclick=()=>inspect(point.dataset.point)
    select.onchange=()=>inspect(select.value)
    inspect(selected)
  }
  const toggles=el.querySelectorAll('.cb-options')
  connect(toggles[0],i=>{mode=i?'board':'private';draw()})
  connect(toggles[1],i=>{view=i;draw()})
  draw()
  watchWidth(el,()=>{if(view)draw()})
}

function change(el,{models}) {
  el.innerHTML=`<div class="cb-flex"><span class="cb-heading">Where did the gains come from?</span>
    <select aria-label="Investigate gains and losses">${models.map(m=>`<option value="${m.id}">${m.name}</option>`).join('')}</select></div>
    <div class="cb-bars"></div><div class="cb-result" aria-live="polite"></div>
    <div class="cb-axis" style="margin-top:1.2rem"></div>`
  const select=el.querySelector('select')
  select.value='neon'
  function draw(){
    const m=models.find(item=>item.id===select.value)
    el.querySelector('.cb-bars').innerHTML=[
      ['Gained',m.gains,m.gains_from_blank,'from blank','from wrong'],
      ['Lost',m.losses,m.losses_to_blank,'to blank','to wrong']
    ].map(([label,total,absent,blank,wrong])=>`<div>${note(label,total)}
      <div class="cb-stack"><span class="cb-absent" style="width:${absent}%"></span><span style="width:${total-absent}%"></span></div>
      <div>${absent} ${blank} · ${total-absent} ${wrong}</div></div>`).join('')
    const both=m.both_attempted?`Of ${m.both_attempted} deliveries answered both times, ${m.private_correct_both} were right in private and ${m.board_correct_both} with notes.`:'No deliveries had an accepted answer both times.'
    el.querySelector('.cb-result').innerHTML=`<span class="cb-num">${signed(m.visible-m.baseline)}</span><div class="cb-callout">${m.baseline} → ${m.visible} correct. ${both}</div>`
    el.querySelector('.cb-axis').textContent=`Bars run from 0 to 100 deliveries. Hatching marks blanks. ${m.readers}/16 workers received notes. ${m.cuts}/48 calls hit the cap.`
  }
  select.onchange=draw
  draw()
}

function routes(el,{outcomes}) {
  el.innerHTML=`<div class="cb-flex"><span class="cb-heading">Sol, route by route</span>${options('Select sample',['First run','Repeat'])}</div>
    <div class="cb-legend"><span><i class="cb-symbol"></i>Private</span><span><i class="cb-symbol solid"></i>With notes</span></div>
    <div class="cb-stage">${[1,2,3,4].map(n=>`<div class="cb-line"><span>Route ${n}</span>
    <div class="cb-scale"><span></span><s></s><i></i><em></em></div><div></div></div>`).join('')}</div>
    <div class="cb-axis">0 to 48 correct per route · Dashed lines show declines</div>
    <div class="cb-result" aria-live="polite"></div>`
  function draw(i){
    const name=i?'sol-repeat':'sol'
    const get=(side,j)=>[...outcomes[name+'_'+side].slice(j*48,j*48+48)].filter(v=>v==='1').length
    const before=[],after=[]
    el.querySelectorAll('.cb-line').forEach((row,j)=>{
      const a=get('private',j),b=get('board',j)
      before.push(a);after.push(b)
      row.querySelector('i').style.left=a/48*100+'%'
      row.querySelector('em').style.left=b/48*100+'%'
      const bar=row.querySelector('s')
      bar.style.left=Math.min(a,b)/48*100+'%'
      bar.style.width=Math.abs(b-a)/48*100+'%'
      bar.classList.toggle('left',a>b)
      row.lastElementChild.innerHTML=`${a} → ${b} <b>${signed(b-a)}</b>`
    })
    el.querySelector('.cb-result').innerHTML=`<span class="cb-num">${signed(sum(after)-sum(before))}</span><div class="cb-callout">${sum(before)} → ${sum(after)} correct. Route 3 contributed ${signed(after[2]-before[2])}. The other three together contributed ${signed(sum(after)-sum(before)-after[2]+before[2])}.</div>`
  }
  connect(el,draw)
  draw(0)
}

function evidence(el,{projects}) {
  el.innerHTML=`<div class="cb-flex"><span class="cb-heading">Who has the files?</span>
    ${options('Evidence available at preparation',['Everyone','One quarter each'])}</div>
    <div class="cb-stage"></div>
    ${legend([['both','Pass'],['','Miss'],['gain','Newly right'],['loss','Newly wrong']])}
    <div class="cb-result" aria-live="polite"></div>`
  function draw(split){
    const subset=projects.filter(p=>p.split===split)
    const totals=[0,0]
    const rows=Object.entries({research:'Research',finance:'Finance',software:'Software',launch:'Launch'}).map(([id,name])=>{
      const items=subset.filter(p=>p.field===id)
      const seats=['private','board'].map((arm,j)=>{
        const score=sum(items.flatMap(t=>t[arm]))
        totals[j]+=score
        return `<div class="cb-seat">${items.map(t=>`<span>${t[arm].map((v,i)=>{
          const cls=j&&v!==t.private[i]?(v?'gain':'loss'):(v?'pass':'')
          return `<i class="cb-tile ${cls}" title="Project ${t.seed} · Worker ${i+1} · ${v?'Pass':'Miss'}"></i>`
        }).join('')}</span>`).join('')}<b>${score}/8</b></div>`
      })
      return `<div class="cb-project"><span>${name}</span>${seats.join('')}</div>`
    })
    el.querySelector('.cb-stage').innerHTML=`<div class="cb-project cb-kicker"><span></span><b>Private</b><b>With notes</b></div>${rows.join('')}`
    el.querySelector('.cb-result').innerHTML=`<span class="cb-num">${totals.join(' → ')}</span><div class="cb-callout">of 32 correct. ${split?'Three launch gains on one project and two on the other.':'A launch gain and a research loss canceled out.'}</div>`
  }
  connect(el,draw)
  draw(0)
}

const renderers={repeat,fork,rank,change,routes,bounds,evidence}
let dataset
async function init(){
  const figures=[...document.querySelectorAll('figure[data-cb]:not([data-ready])')]
  if(!figures.length)return
  dataset??=document.querySelector('#cb-data')?JSON.parse(document.querySelector('#cb-data').textContent):
    fetch(new URL('study.json',import.meta.url)).then(r=>r.json())
  const data=await dataset
  for(const figure of figures){
    if(!figure.isConnected||figure.dataset.ready)continue
    const target=figure.querySelector('.cb-live')
    const fallback=target.textContent
    try{
      renderers[figure.dataset.cb](target,data)
      figure.dataset.ready='yes'
    }catch(error){target.textContent=fallback;console.error(error)}
  }
}
document.addEventListener('astro:page-load',init)
init().catch(()=>{/* Leave readable captions and summaries intact if the export is unavailable. */})


function bounds(el,data){
  const scores=data.comparisons['sol/sol-repeat/board'].bounds
  const rows=['Team','Routes','Workers','Deliveries']
  const explanations=[
    'A net loss of two. If you only saw the totals, the same 125 deliveries could have passed both times.',
    'One route gained 27. The other three lost 9, 9 and 11. Those changes cannot cancel across routes here.',
    'At least 86 have to change once you keep each worker’s score. Only six more changes appear at the level of individual deliveries.',
    'With every assignment matched, the count is exact. The second run added 45 passes and lost 47.'
  ]
  el.innerHTML=`<div class="cb-heading">How much can a report hide?</div>
    <div class="cb-cut" role="group" aria-label="Break down both scores by reporting level">${scores.map(({groups,gains,losses},i)=>
      `<button type="button" aria-pressed="false"><span>${groups} ${rows[i].toLowerCase()}</span><span>${gains+losses}</span></button>`).join('')}</div>
    <div class="cb-accounting"><div><div class="cb-flex"><span>Lost</span><b></b></div><div class="cb-ticks">${'<i></i>'.repeat(48)}</div></div>
    <div><div class="cb-flex"><b></b><span>Gained</span></div><div class="cb-ticks">${'<i></i>'.repeat(48)}</div></div></div>
    <div class="cb-result" aria-live="polite"></div>`
  function draw(i){
    const s=scores[i]
    el.querySelectorAll('.cb-ticks').forEach((bar,j)=>{
      const n=j?s.gains:s.losses
      bar.previousElementSibling.querySelector('b').textContent=(i===3?'':'≥ ')+n
      ;[...bar.children].forEach((tick,k)=>tick.classList.toggle('lit',k<n))
    })
    el.querySelector('.cb-result').innerHTML=`<span class="cb-num">${s.gains+s.losses}</span><div class="cb-callout">${explanations[i]}</div>`
  }
  connect(el,draw)
  el.querySelectorAll('button')[2].click()
}

