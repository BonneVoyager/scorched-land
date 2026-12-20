// Transient pixel effects use unscaled battlefield coordinates.
window.fx = (() => {
  const clouds = [], flashes = [], fragments = [], scrap = [];
  const random = (lo, hi) => lo + Math.random() * (hi - lo);
  const snap = n => Math.round(n / 4) * 4;
  // Match debris to the exposed strata. The desert retains its atlas colors.
  const desert = {dark:'#471a33',soil:'#b34331',cap:'#ffcd76',face:'#b25841'};
  const material = () => worldMaterials[game.map.world] || desert;

  function cloud(x, y, vx, vy, size, life, color) {
    clouds.push({ x, y, vx, vy, size, life, color, age: 0 });
  }

  function scatter(x, y, direction, spread, speed, count, dirt) {
    for (let i = 0; i < count; i++) {
      const a = direction + random(-spread, spread), v = speed * random(.35, 1);
      fragments.push({
        x, y, vx: v * Math.cos(a), vy: v * Math.sin(a), dirt,
        size: dirt ? random(6, 14) : random(3, 7),
        age: 0, life: dirt ? random(.55, 1.1) : random(.2, .8)
      });
    }
  }

  function blast(x, y, r) {
    const rock=material();
    flashes.push({ x, y, r, age: 0, life: .42 });
    for (let i = 0; i < 15; i++) {
      const a = random(-Math.PI, 0), d = random(.15, .95) * r;
      cloud(x + d * Math.cos(a), y + d * Math.sin(a),
        random(-30, 55), random(-125, -55), r * random(.2, .48),
        random(.85, 1.58), rock===desert ? (i%2?'#4d2840':'#743a4a') : (i%2?rock.dark:rock.soil));
    }
    scatter(x, y, -Math.PI / 2, 1.35, 410 + 2 * r, .23 * r, true);
    scatter(x, y, -Math.PI / 2, 1.8, 540 + 2 * r, .38 * r, false);
  }

  function muzzle(x, y, angle) {
    for (let i = 0; i < 6; i++) {
      const a = angle + random(-.45, .45);
      cloud(x, y, Math.cos(a) * random(65, 165), Math.sin(a) * random(65, 165) - 25,
        random(9, 21), random(.28, .65), '#ffdfa3');
      flashes.push({ x: x + i * 9 * Math.cos(angle), y: y + i * 9 * Math.sin(angle),
        r: 23 - i * 3, age: 0, life: .14 });
    }
    scatter(x, y, angle, .48, 340, 9, false);
  }

  function trail(x, y) {
    cloud(x, y, random(-8, 12), random(-30, -10),
      random(4, 9), random(.26, .48), '#ffedca');
  }

  function landing(x,y) {
    const rock=material();
    for (const dir of [-1,1]) {
      for (let i=0;i<5;i++) {
        cloud(x+dir*(23+i*4),y-6,dir*random(48,126),random(-59,-16),
          random(6,14),random(.22,.47),i%2?rock.cap:rock.face);
      }
    }
  }

  function wreck(t) {
    if(!reduceMotion.matches) scrap.push(...tankFragments(t));
  }

  function update(dt) {
    for (const list of [clouds, flashes, fragments]) {
      for (let i = list.length - 1; i >= 0; i--) {
        if ((list[i].age += dt) >= list[i].life) list.splice(i, 1);
      }
    }
    for(let i=scrap.length-1;i>=0;i--) {
      const p=scrap[i];
      stepFragment(p,dt);
      if(p.age<p.life) continue;
      scrap.splice(i,1);
      if(p.kind==='ammo') {
        blast(p.x,p.y,34);
        emit('sound','hit');
      }
    }
  }

  // Rasterize each puff on the same grid as the debris and smoke.
  function disc(ctx, x, y, r, color) {
    ctx.fillStyle = color;
    x = snap(x);
    y = snap(y);
    for (let dy = -Math.floor(r / 4) * 4; dy <= r; dy += 4) {
      const half = snap(Math.sqrt(r * r - dy * dy));
      ctx.fillRect(x - half, y + dy, 2 * half + 4, 4);
    }
  }

  function fireball(ctx, { x, y, r, age, life }) {
    const t = age / life, expansion = 1 - .68 * (1 - t) ** 9;
    const size = r * expansion * (1 - t ** 2);
    y -= r * t * .6;
    ctx.globalAlpha = .18 * (1 - t) ** 2;
    for (let i = 0; i < 3; i++) {
      disc(ctx, x, y, r * (.75 + expansion * (.4 + i * .28)), '#ffb340');
    }
    ctx.globalAlpha = Math.min(1, (1 - t) * 3);
    // Paint each whole color band before its hotter core so the lobes merge.
    const colors = ['#d03626', '#ff6a17', '#ffc02c', '#fff6b8'];
    for (let j = 0; j < colors.length; j++) {
      const band = 1 - j * (.12 + t * .31);
      if (band <= 0) break;
      disc(ctx, x, y, size * band * .85, colors[j]);
      if (life < .2) continue;
      for (let i = 0; i < 9; i++) {
        const a = i * (2 * Math.PI / 9);
        const d = r * (.48 + .1 * Math.sin(i * 5)) * expansion;
        disc(ctx, x + Math.cos(a) * d, y + Math.sin(a) * d,
          size * band * (.44 + .07 * Math.cos(i * 3)), colors[j]);
      }
    }
  }

  function draw(ctx,wind) {
    ctx.save();
    const rock=material();
    for (const p of clouds) {
      const t = p.age / p.life;
      ctx.globalAlpha = .72 * (1 - t) * Math.min(1, t * 9);
      disc(ctx, p.x + p.age * (p.vx + wind * 5), p.y + p.age * p.vy, p.size * (.45 + t), p.color);
    }
    for (const p of fragments) {
      const t = p.age, remaining = 1 - t / p.life;
      const x = snap(p.x + p.vx * t), y = snap(p.y + p.vy * t + 490 * game.rules.gravity/100 * t * t);
      const size = Math.max(4, snap(p.size * Math.sqrt(remaining)));
      ctx.globalAlpha = Math.min(1, remaining * 4);
      ctx.fillStyle = p.dirt ? rock.dark : '#ff6312';
      ctx.fillRect(x, y, size, size + 4);
      ctx.fillStyle = p.dirt ? rock.soil : '#ffea86';
      ctx.fillRect(x, y, size, 4);
    }
    for (const flash of flashes) fireball(ctx, flash);
    for (const p of scrap) drawFragment(ctx,p);
    ctx.restore();
  }

  function clear() {
    clouds.length = flashes.length = fragments.length = scrap.length = 0;
  }

  return { clear, update, draw, blast, muzzle, trail, landing, wreck };
})();
