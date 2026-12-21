// The workshop edits human players in a draft. Only the commit button
// hands the selected loadouts and purchases back to the match.
const {openGarage,drawGarageTank,paintNames} = (() => {
  const paintNames = ['Gold','Scarlet','Sky','Violet','Lime','Rose','Orange','Mint'];

  function drawGarageTank(canvas,player,rules) {
    const g=canvas.getContext('2d');
    g.imageSmoothingEnabled=false;
    const rect=(x,y,w,h,color)=>{
      g.fillStyle=color;
      g.fillRect(x,y,w,h);
    };
    const edge='#1a1223', steel='#675569', body=paints[player.paint];
    const scout=player.chassis===1, siege=player.chassis===2;
    const left=scout?68:siege?58:63, width=scout?40:siege?61:50;
    g.drawImage(document.getElementById('atlas'),512,208,810,258,0,0,180,57);
    // Sandstone, track shadow and individually sprung road wheels.
    for(let i=0;i<180;i+=2) {
      const y=Math.round(44+Math.sin(i*.08)+Math.sin(i*.16)+Math.cos(i*.51));
      rect(i,y,2,58-y,'#ffb142');
      rect(i,y+2,2,58-y,'#ae4930');
      rect(i,y+5+Math.round(Math.sin(i*.25)*2),2,8,'#762536');
      rect(i,y+8+Math.round(Math.cos(i*.23)*2),2,7,'#451d32');
    }
    rect(60,44,69,2,'#712234');
    rect(left,34,width,8,edge);
    rect(left+3,32,width-6,13,edge);
    rect(left+2,35,width-4,6,steel);
    const wheels=player.chassis===2?6:scout?4:5;
    for(let i=0;i<wheels;i++){
      const x=left+2+Math.floor((width-5)*i/wheels);
      rect(x,35,8,6,edge);
      rect(x+1,34,6,8,edge);
      rect(x+2,36,4,4,'#a7827c');
      rect(x+3,37,2,2,'#432838');
    }
    for(let i=0;i<width-7;i+=4) rect(left+4+i,42,3,2,rules.gear && player.gear===2?'#f8cb7d':steel);
    rect(left,29,width,5,edge);
    rect(left+3,27,width-6,4,edge);
    rect(left+2,30,width-4,2,body);
    rect(left+4,28,width-8,3,body);
    if(rules.gear && player.gear===1) {
      for(let x=left+5;x<left+width-6;x+=8) {
        rect(x,29,6,4,steel);
        rect(x,29,6,1,'#e4b7a3');
      }
    }
    const y=scout?22:siege?16:19;
    const barrel=siege?8:scout?4:6;
    for(let i=0;i<27;i++) {
      const b=y+1-Math.floor(i*.38);
      rect(95+i,b,2,barrel,edge);
      if(i<26) rect(95+i,b+1,1,barrel-2,body);
    }
    rect(117,y-10,6,barrel+2,edge);
    rect(118,y-9,3,barrel,body);
    rect(79,y-4,10,5,edge);
    rect(80,y-3,8,1,body);
    rect(74,y,25,28-y,edge);
    rect(71,y+3,31,25-y,edge);
    rect(75,y+1,23,26-y,body);
    rect(73,y+4,27,23-y,body);
    rect(76,y+1,17,1,'#fff2bb');
    rect(73,25,27,2,'#370e234d');
    g.save();g.translate(88,44);g.scale(.5,.5);
    classHardware(g,player,rules.classPowers);
    g.restore();
    if(rules.gear && player.gear===0) {
      for(let step=0;step<99;step++) {
        const a=step*Math.PI/98;
        rect(88+Math.round(40*Math.cos(a)),43-Math.round(40*Math.sin(a)),2,2,'#bafff7cc');
      }
    } else if(rules.gear && player.gear===3) {
      // Striped canopy and shrouds on the rear deck.
      for(let dx=-17;dx<=17;dx++) {
        const top=5+Math.round(.031*dx*dx);
        rect(56+dx,top,1,16-top,edge);
        rect(56+dx,top+1,1,14-top,Math.abs(dx)<4 || Math.abs(dx)>10?'#ff6339':'#ffe6a9');
      }
      for(const x of [39,51,62,73]) for(let i=0;i<14;i++) {
        rect(x+Math.round((left+3-x)*i/14),15+i,1,1,edge);
      }
    } else if(rules.gear && (player.gear===4 || player.gear===5)) {
      const reflect=player.gear===4;
      const color=reflect?'#f5a2ff':'#66f8ec';
      for(let i=0;i<27;i++) {
        const x=reflect?131+Math.round(Math.abs(i-13)*.38):136-Math.round(i*.45);
        rect(x,16+i,6,1,edge);
        rect(x+1,16+i,4,1,color);
        rect(x+4,16+i,1,1,'#fffde1');
      }
      for(let i=0;i<10;i++) rect(143+i,28-(reflect?0:i),2,2,color);
      for(let i=0;i<5;i++) {
        rect(153-i,28-(reflect?i:10),2,2,color);
        rect(153-(reflect?i:0),28-(reflect?-i:10-i),2,2,color);
      }
    }
  }

  function openGarage(between,onCommit,onCancel) {
    const {rules}=game;
    const initial=between?game.players:freshRoster(game.players,rules);
    const players=initial.map((p,i)=>({...p,name:game.players[i].name,ammo:p.ammo.slice()}));
    const categories=[
      ['chassis','Chassis',chassis,true],
      ['gear','Gear',gear,rules.gear],
      ['ability','Ability',abilities,rules.abilities]
    ];
    const unlimited=rules.ammunition==='unlimited';
    const trading=shopOpen(rules);
    const shopTitle=trading?'Ammo shop':'Arsenal';
    const allowed=i=>allowedWeapon(rules,i);
    const sellable=i=>i && trading && allowed(i);
    if(!rules.fuel) for(const p of players) if(p.ability===1) p.ability=0;
    const pageSize=6;
    let active=0;
    const dialog=document.createElement('dialog');
    dialog.id='garage';
    dialog.setAttribute('aria-labelledby','garageHeading');
    dialog.innerHTML=`
      <header>
        <h2 id="garageHeading">Garage</h2>
        <div class="g-players" role="group" aria-label="Local players">${players.map((p,i)=>isBot(i)?'':
          '<button data-player="'+i+'"><span></span>'+
          (rules.teams==='sides'?'<small>'+teamName(game.tanks[i].team)+'</small>':'')+'</button>').join('')}</div>
        <div class="g-wallet" aria-live="polite"></div>
      </header>
      <div class="g-result" ${between?'':'hidden'}></div>
      <div class="g-panels">
        <section class="g-build" aria-label="Tank customization">
          <canvas width="180" height="57" aria-label="Selected tank"></canvas>
          <div class="g-swatches">${paints.map((color,i)=>
            '<button data-paint="'+i+'" style="--paint:'+color+'" aria-label="'+paintNames[i]+' paint"></button>').join('')}</div>
          ${categories.map(([key,label,,enabled])=>`
            <div class="g-choice" data-option="${key}">
              <button data-change="-1" aria-label="Previous ${label}" ${enabled?'':'disabled'}>‹</button>
              <div><small>${label}${key==='ability' && enabled && !rules.fuel?' · No boost':''}</small> <strong></strong><p></p>
                ${key==='chassis' && rules.classPowers?'<p class="g-passive"><b></b> <span></span></p>':''}</div>
              <button data-change="1" aria-label="Next ${label}" ${enabled?'':'disabled'}>›</button>
            </div>`).join('')}
        </section>
        <section class="g-shop" aria-label="${shopTitle}">
          <div class="g-head"><strong>${shopTitle}</strong>
            ${Array.from({length:Math.ceil(weapons.length/pageSize)},(_,i)=>{
              const range=(i*pageSize+1)+'–'+Math.min((i+1)*pageSize,weapons.length);
              return '<button data-weapon-page="'+i+'" aria-label="Weapons '+range+'">'+range+'</button>';
            }).join('')}
          </div>
          ${weapons.map((w,i)=>`<div class="g-item" style="--weapon:${w.color}" data-allowed="${allowed(i)}">
            <button data-inspect="${i}" aria-label="Inspect ${w.name}">
              <canvas width="28" height="28" aria-hidden="true"></canvas>
              <span><strong>${w.name}</strong><small>${w.hint}</small></span>
            </button>
            <span class="g-stock"></span>
            ${sellable(i)?`<button data-refund="${i}" aria-label="Refund ${w.name}">−</button>
                 <button data-buy="${i}" aria-label="Buy ${w.name}">+ ${w.price}</button>`
                :`<small class="g-free">${!allowed(i)?'Off':!i||unlimited?'Unlimited':'Stock only'}</small>`}
          </div>`).join('')}
          <div class="g-detail" aria-live="polite"><strong></strong><span></span></div>
        </section>
      </div>
      <footer>
        <button data-cancel>Back</button>
        <button data-commit>${between?'Next round':'Start match'}</button>
      </footer>`;
    document.querySelector('main').append(dialog);
    const find=selector=>dialog.querySelector(selector);
    const all=selector=>dialog.querySelectorAll(selector);
    if(between) {
      const result=find('.g-result');
      const title=document.createElement('strong');
      title.textContent=game.result;
      result.append(title);
      game.score.forEach((score,i)=>{
        const label=document.createElement('span');
        label.textContent=teamName(i)+' '+score;
        result.append(label);
      });
    }
    all('.g-item canvas').forEach((canvas,i)=>drawWeaponIcon(canvas.getContext('2d'),i,0,0,canvas.width));
    function inspect(index) {
      const currentPage=Math.floor(index/pageSize);
      for(const b of all('[data-weapon-page]')) b.setAttribute('aria-pressed',+b.dataset.weaponPage===currentPage);
      all('.g-item').forEach((item,i)=>{
        item.hidden=Math.floor(i/pageSize)!==currentPage;
        item.querySelector('[data-inspect]').setAttribute('aria-pressed',i===index);
      });
      const w=weapons[index], detail=find('.g-detail');
      detail.style.setProperty('--weapon',w.color);
      detail.querySelector('strong').textContent=w.name+' · '+w.family+(w.damage?' · '+w.damage+' DMG':'');
      detail.querySelector('span').textContent=w.detail;
    }
    function refreshGarage() {
      const p=players[active];
      all('[data-player]').forEach(el=>{
        const i=+el.dataset.player;
        el.style.setProperty('--paint',paints[players[i].paint]);
        el.setAttribute('aria-pressed',i===active);
      });
      find('.g-wallet').textContent=trading?p.credits+' credits':unlimited?'Unlimited':'Shop off';
      drawGarageTank(find('.g-build canvas'),p,rules);
      all('[data-paint]').forEach((el,i)=>el.setAttribute('aria-pressed',i===p.paint));
      const stats=tankStats(p,rules);
      for(const [key,,choices,enabled] of categories) {
        const option=choices[p[key]];
        const row=find('[data-option="'+key+'"]');
        row.querySelector('strong').textContent=enabled?option.name:'Off';
        row.querySelector('p').textContent=!enabled?'Match rule':key==='chassis'?
          stats.health+' HP · '+stats.fuel+' fuel · '+stats.speed+' speed':option.hint;
        if(key==='chassis' && rules.classPowers) {
          row.querySelector('.g-passive b').textContent=className(p)+' ·';
          row.querySelector('.g-passive span').textContent=!rules.fuel && p.chassis!==2?
            'Requires fuel':classHint(p);
        }
      }
      all('.g-item').forEach((el,i)=>{
        const count=p.ammo[i];
        el.querySelector('.g-stock').textContent=!allowed(i)?'–':!i||unlimited?'∞':'×'+count;
        if(!sellable(i)) return;
        el.querySelector('[data-refund]').disabled=count<=initial[active].ammo[i];
        el.querySelector('[data-buy]').disabled=p.credits<weapons[i].price || count>=9;
      });
    }
    function finish(commit) {
      dialog.close();
      dialog.remove();
      if(commit) onCommit(players);
      else onCancel();
    }
    dialog.onkeydown=e=>e.stopPropagation();
    dialog.oncancel=e=>{e.preventDefault();finish(false);};
    dialog.onclick=e=>{
      const button=e.target.closest('button');
      if(!button || button.disabled) return;
      const p=players[active], d=button.dataset;
      sfx.play('select');
      if ('commit' in d || 'cancel' in d) return finish('commit' in d);
      if('weaponPage' in d) return inspect(+d.weaponPage*pageSize);
      if('inspect' in d) return inspect(+d.inspect);
      if (d.player) active=+d.player;
      if (d.paint) {
        const other=players.find(player=>player.paint===+d.paint);
        if(other) other.paint=p.paint;
        p.paint=+d.paint;
      }
      if (d.change) {
        const key=button.parentElement.dataset.option;
        const size=categories.find(([k])=>k===key)[2].length;
        p[key]=(p[key]+Number(d.change)+size)%size;
        if(key==='ability' && !rules.fuel && p[key]===1) p[key]+=Number(d.change);
      }
      if (d.buy || d.refund) {
        const i=Number(d.buy || d.refund), delta=d.buy?1:-1;
        changeStock(p,i,delta,initial[active].ammo[i]);
        inspect(i);
      }
      refreshGarage();
    };
    for(const button of all('[data-player]')) {
      button.firstElementChild.textContent=players[+button.dataset.player].name;
    }
    inspect(0);
    refreshGarage();
    dialog.showModal();
  }
  return {openGarage,drawGarageTank,paintNames};
})();
