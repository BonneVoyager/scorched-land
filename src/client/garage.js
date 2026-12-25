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
    const edge='#1a1223';
    g.drawImage(document.getElementById('atlas'),512,208,810,258,0,0,180,57);
    // Sandstone and track shadow.
    for(let i=0;i<180;i+=2) {
      const y=Math.round(44+Math.sin(i*.08)+Math.sin(i*.16)+Math.cos(i*.51));
      rect(i,y,2,58-y,'#ffb142');
      rect(i,y+2,2,58-y,'#ae4930');
      rect(i,y+5+Math.round(Math.sin(i*.25)*2),2,8,'#762536');
      rect(i,y+8+Math.round(Math.cos(i*.23)*2),2,7,'#451d32');
    }
    rect(60,44,69,2,'#712234');
    if(rules.gear && player.gear===0) {
      for(let step=0;step<99;step++) {
        const a=step*Math.PI/98;
        rect(88+Math.round(40*Math.cos(a)),43-Math.round(40*Math.sin(a)),2,2,'#bafff7cc');
      }
    } else if(rules.gear && player.gear===3) {
      // Striped canopy and shrouds on the rear deck.
      const left=[63,67,60][player.chassis];
      for(let dx=-17;dx<=17;dx++) {
        const top=5+Math.round(.031*dx*dx);
        rect(49+dx,top,1,16-top,edge);
        rect(49+dx,top+1,1,14-top,Math.abs(dx)<4 || Math.abs(dx)>10?'#ff6339':'#ffe6a9');
      }
      for(const x of [32,44,55,66]) for(let i=0;i<14;i++) {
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
      // Outline the small direction arrow against the sunset.
      for(const d of [1,0]) {
        const dot=(x,y)=>rect(x-d,y-d,2+2*d,2+2*d,d?edge:color);
        for(let i=0;i<10;i++) dot(143+i,28-(reflect?0:i));
        for(let i=0;i<5;i++) {
          dot(153-i,28-(reflect?i:10));
          dot(153-(reflect?i:0),28-(reflect?-i:10-i));
        }
      }
    }
    // Match the live tank at half scale, with a low angle to show the gear.
    g.save();g.translate(88,44);g.scale(.5,.5);
    drawTankModel(g,{x:0,y:0,dir:1,angle:22,color:paints[player.paint],
      chassis:player.chassis,gear:rules.gear?player.gear:-1});
    classHardware(g,player,rules.classPowers);
    g.restore();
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
    let active=0, inspected=0;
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
            ${sellable(i)?`<button data-refund="${i}" aria-label="Refund ${w.name} for ${w.price} credits">−</button>
                 <button data-buy="${i}" aria-label="Buy ${w.name} for ${w.price} credits"></button>`
                :`<small class="g-free">${!allowed(i)?'Off':!i||unlimited?'Unlimited':'Stock only'}</small>`}
          </div>`).join('')}
          <div class="g-detail" aria-live="polite" aria-atomic="true">
            <strong></strong> <b></b> <span></span>
          </div>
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
      inspected=index;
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
      const p=players[active], count=p.ammo[index], added=count-initial[active].ammo[index];
      const status=detail.querySelector('b');
      status.classList.toggle('g-added',added>0);
      if(added>0) status.textContent=added+' added';
      else if(!sellable(index)) status.textContent='';
      else if(count>=9) status.textContent='Stock full';
      else status.textContent=p.credits<w.price?(w.price-p.credits)+' credits short':'';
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
        const buy=el.querySelector('[data-buy]'), price=weapons[i].price;
        buy.disabled=p.credits<price || count>=9;
        buy.textContent=count>=9?'Full':'+ '+price;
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
      // The rest of the row, including a disabled price, explains the item.
      const row=e.target.closest('.g-item');
      const button=e.target.closest('button') || row?.querySelector('[data-inspect]');
      if(!button || button.disabled) return;
      const p=players[active], d=button.dataset;
      sfx.play('select');
      if ('commit' in d || 'cancel' in d) return finish('commit' in d);
      if('weaponPage' in d) return inspect(+d.weaponPage*pageSize);
      if('inspect' in d) return inspect(+d.inspect);
      if (d.player) {
        active=+d.player;
        inspect(inspected);
      }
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
      const focused=row && button.matches(':focus-visible');
      refreshGarage();
      // Keep keyboard focus on the weapon after the last purchase or refund.
      if(focused && button.disabled) row.querySelector('[data-inspect]').focus();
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
