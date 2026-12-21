"use strict";
// Satu model untuk WebGL dan untuk prarender di perangkat tanpa WebGL.
// Satuan dunia meter. Y ke atas, Z mendekati kamera, arah hadap lokal +Z.
globalThis.Tawaf3D = (() => {
  const tau = Math.PI * 2, poses = 16, views = 32;
  const atlas = { width:36, height:64, foot:55, scale:28, views };
  function model(dark, phase) {
    const points = [], triangles = [];
    const swing = Math.cos(phase), bounce = .033 * Math.sin(phase)**2;
    const hip = .91 + bounce;
    const ivory = [.98,.88,.82], charcoal = [.22,.166,.19];
    const cloth = dark ? charcoal : ivory, skin = [.62,.39,.285], hair = [.22,.143,.13];
    // Penampang elips berurutan, dari bawah ke atas, dengan normal halus.
    function shape(color, rings, sides=8) {
      const first = points.length/9;
      for(let j=0;j<rings.length;j++) {
        const [y,rx,rz,x=0,z=0] = rings[j];
        const low=rings[Math.max(0,j-1)], high=rings[Math.min(rings.length-1,j+1)];
        const slope = (low[1]-high[1]+low[2]-high[2]) / (2*(high[0]-low[0]));
        for(let i=0;i<sides;i++) {
          const t = tau*i/sides, c=Math.cos(t), s=Math.sin(t);
          const norm = Math.hypot(c*rz, s*rx, slope*(rx+rz)*.5);
          points.push(x+rx*c,y,z+rz*s, c*rz/norm,slope*(rx+rz)*.5/norm,s*rx/norm,...color);
          if(!j) continue;
          const a=first+sides*(j-1)+i, b=first+sides*(j-1)+(i+1)%sides;
          triangles.push(a,a+sides,b,b,a+sides,b+sides);
        }
      }
    }
    for (const side of [-1,1]) {
      // Telapak menapak saat kaki menopang beban, lalu terangkat saat melangkah.
      const step = side*swing, lift = Math.max(0,-side*Math.sin(phase));
      const x = side*.104, z = step*.291, y=lift*.119;
      const knee = .49 + lift*.045, kz=.065+z*.49+lift*.102;
      shape(hair,[[y,.068,.135,x,z+.066],[y+.069,.066,.117,x,z+.058],[y+.10,.044,.058,x,z]],6);
      shape(dark?charcoal:skin,[[y+.053,.052,.05,x,z],[knee,.078,.075,x,kz],[hip,.103,.097,x,0]],6);
      const elbow = -.14*step;
      const wrist = -.263*step+.085;
      shape(cloth,[[hip-.035,.06,.068,side*.265,wrist],[hip+.183,.08,.083,side*.256,elbow],
        [hip+.452,.088,.11,side*.206,-.006],[hip+.52,.038,.049,side*.18,0]],6);
      shape(skin,[[hip-.175,.029,.035,side*.264,wrist+.013],[hip-.12,.049,.057,side*.26,wrist+.02],
        [hip,.049,.053,side*.265,wrist]],6);
    }
    // Bahu dan lipatan kain mengikuti langkah.
    const spread = Math.abs(swing);
    shape(cloth,[
      [dark?.089:.27,.238,.205+spread*.133,0,-.01],
      [.48,.223,.201+.087*spread,0,.04],[.82,.21,.172,0,.01],
      [hip+.1,.199,.148],[hip+.365,.244,.173,0,.012],
      [hip+.486,.232,.14,0,.022],[hip+.552,.075,.087,0,.033]
    ],10);
    if(!dark) {
      shape([1,.932,.87],[[hip+.109,.219,.17],[hip+.16,.211,.177],[hip+.388,.248,.181,0,.012],
        [hip+.486,.235,.142,0,.022],[hip+.543,.098,.104,0,.033]],8);
    } else {
      shape([.255,.19,.198],[[hip+.218,.243,.187,0,-.03],[hip+.435,.245,.17,0,-.008],
        [hip+.60,.142,.159,0,.003],[hip+.755,.142,.144,0,.036],[hip+.828,.032,.04,0,.05]]);
    }
    shape(skin,[[hip+.503,.068,.08,0,.042],[hip+.58,.073,.089,0,.061],
      [hip+.648,.106,.121,0,.063],[hip+.732,.109,.119,0,.061],[hip+.792,.05,.054,0,.045]]);
    if(!dark) shape(hair,[[hip+.694,.118,.127,0,.048],[hip+.758,.107,.118,0,.048],
      [hip+.8,.07,.078,0,.046],[hip+.818,.006,.007,0,.046]]);
    return {vertices: new Float32Array(points), indices:new Uint16Array(triangles)};
  }

  // Tetap sama setelah jeda, rotasi layar, atau berpindah renderer.
  function group(seed=25122026) {
    const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const people=[];
    for(let lane=0;lane<13;lane++) {
      const r=11.95+lane*1.12, count=Math.floor(tau*r/(1.38+rand()*.55));
      const speed=(1.03+rand()*.26)/r, offset=rand()*tau;
      for(let i=0;i<count;i++) {
        if(rand()<.23) continue;
        const dark=rand()<.17;
        people.push({radius:r+(rand()-.5)*.48, angle:offset+(i+rand()*.33)*tau/count, speed,
          size:(dark?.87:.91)+rand()*.155, tone:.8+rand()*.24, dark, phase:rand()});
      }
    }
    return people;
  }

  function position(person, seconds) {
    const a=person.angle+person.speed*seconds;
    const radius=person.radius+.075*Math.sin(.66*seconds+person.phase*tau);
    const sin=Math.sin(a), cos=Math.cos(a);
    // Dilihat dari atas, berlawanan arah jarum jam. Ka'bah di kiri jemaah.
    const x=radius*cos, z=-radius*sin, distance=1/(1-z/85);
    const u=583+19.85*x*distance, v=204+5.54*z*distance;
    const stride=person.phase+seconds*person.speed*person.radius/(1.2*person.size);
    const pose=Math.floor(stride*poses)%poses+Number(person.dark)*poses;
    return {x,z,u,v,distance,sin,cos,pose,view:Math.round(a*views/tau)%views,
      size:person.size,tone:person.tone};
  }

  function scene(people,seconds) {
    const visible=[];
    for(const person of people) {
      const p=position(person,seconds);
      if(p.u < -18 || p.u>1016 || p.v>428) continue;
      if(p.z<0 && p.u>396 && p.u<772) continue;
      visible.push(p);
    }
    return visible;
  }
  // Ikuti ukuran dan titik fokus CSS object-fit pada ilustrasi.
  function layout(width,height,px,py) {
    const scale=Math.max(width/1672,height/941);
    return {scale, left:(width-1672*scale)*px+672*scale, top:(height-941*scale)*py+576*scale};
  }
  return {tau,poses,atlas,model,group,position,scene,layout};
})();
