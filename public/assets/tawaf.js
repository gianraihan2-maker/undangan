"use strict";
(() => {
  const world=globalThis.Tawaf3D;
  const layer=document.querySelector("#tawaf"), picture=document.querySelector(".panorama img");
  const envelope=document.querySelector("#amplop");
  if(!world || !layer || !picture) return;

  // Ka'bah tetap pada titik yang sama di ilustrasi. Hanya jemaah yang bergerak.
  const vs=`#version 300 es
    precision highp float;
    layout(location=0) in vec3 pos;
    layout(location=1) in vec3 normal;
    layout(location=2) in vec3 tint;
    layout(location=3) in vec4 path;
    layout(location=4) in vec2 param;
    uniform bool shadow;
    out vec3 color;
    out vec2 uv;
    out vec2 maskCoord;
    void main(){
      mat2 rot=mat2(-path.w,path.z,-path.z,-path.w);
      vec3 p=pos*param.x;
      if(shadow){
        uv=pos.xy;
        p=vec3(.34+uv.x*.84,0.,.38+uv.y*.63+uv.x*.37)*param.x;
        color=vec3(.20,.065,.056);
      }else{
        uv=vec2(0.);
        p.xz=rot*p.xz;
        vec3 n=normal;
        n.xz=rot*n.xz;
        float sun=max(0.,dot(n,vec3(-.39,.69,-.61)));
        float lit=.69+.35*sun+.05*pos.y;
        color=(tint*vec3(lit+.075*sun,lit,lit-.073*sun)+vec3(.031,.004,.018))*param.y;
      }
      p.xz+=path.xy;
      float d=1.-p.z/85.;
      vec2 px=vec2(583.,204.)+vec2(19.85*p.x,5.54*p.z-19.09*p.y)/d;
      maskCoord=vec2(px.x,path.y);
      gl_Position=vec4(px.x/500.-1.,1.-px.y/182.5,(-p.z-.29*p.y)/42.,1.);
    }`;
  const fs=`#version 300 es
    precision highp float;
    uniform bool shadow;
    in vec2 maskCoord;
    in vec3 color;
    in vec2 uv;
    out vec4 result;
    void main(){
      if(maskCoord.y<0. && maskCoord.x>382. && maskCoord.x<787.) discard;
      float alpha=shadow ? .47*(1.-smoothstep(.0,1.,dot(uv,uv))) : 1.;
      result=vec4(color,alpha);
    }`;

  function rendererGL(gl,maximum) {
    const shader=gl.createProgram();
    function compile(type,source){
      const part=gl.createShader(type);
      gl.shaderSource(part,source);gl.compileShader(part);
      if(!gl.getShaderParameter(part,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(part));
      gl.attachShader(shader,part);gl.deleteShader(part);
    }
    compile(gl.VERTEX_SHADER,vs);compile(gl.FRAGMENT_SHADER,fs);
    gl.linkProgram(shader);
    if(!gl.getProgramParameter(shader,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(shader));
    gl.useProgram(shader);
    const shade=gl.getUniformLocation(shader,"shadow");
    const instanceBuffer=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,instanceBuffer);
    gl.bufferData(gl.ARRAY_BUFFER,maximum*24,gl.DYNAMIC_DRAW);
    const makeMesh=({vertices,indices})=>{
      const vao=gl.createVertexArray();gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
      for(let k=0;k<3;k++){
        gl.enableVertexAttribArray(k);
        gl.vertexAttribPointer(k,3,gl.FLOAT,false,36,k*12);
      }
      gl.bindBuffer(gl.ARRAY_BUFFER,instanceBuffer);
      for(const [i,n,offset] of [[3,4,0],[4,2,16]]){
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i,n,gl.FLOAT,false,24,offset);
        gl.vertexAttribDivisor(i,1);
      }
      return {vao,length:indices.length,count:0,rows:new Float32Array(maximum*6)};
    };
    const ground=makeMesh({
      vertices:new Float32Array([-1,-1,0,0,0,0,0,0,0, 1,-1,0,0,0,0,0,0,0,
        -1,1,0,0,0,0,0,0,0, 1,1,0,0,0,0,0,0,0]),
      indices:new Uint16Array([0,1,2,1,2,3])
    });
    const meshes=Array.from({length:world.poses*2},(_,i)=>
      makeMesh(world.model(i>=world.poses,world.tau*(i%world.poses)/world.poses)));
    const instance=(mesh,p)=>{
      const v=mesh.rows, k=6*mesh.count++;
      v[k]=p.x;v[k+1]=p.z;v[k+2]=p.sin;v[k+3]=p.cos;v[k+4]=p.size;v[k+5]=p.tone;
    };
    function draw(mesh){
      if(!mesh.count) return;
      gl.bindVertexArray(mesh.vao);
      gl.bufferSubData(gl.ARRAY_BUFFER,0,mesh.rows,0,mesh.count*6);
      gl.drawElementsInstanced(gl.TRIANGLES,mesh.length,gl.UNSIGNED_SHORT,0,mesh.count);
      mesh.count=0;
    }
    return people=>{
      gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      for(const p of people) {instance(ground,p); instance(meshes[p.pose],p)}
      gl.disable(gl.DEPTH_TEST);gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      gl.uniform1i(shade,1);draw(ground);
      gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);
      gl.uniform1i(shade,0);meshes.forEach(draw);
    };
  }

  // Perangkat tanpa WebGL memakai 32 arah pandang dari model 3D yang sama.
  async function rendererLite(canvas) {
    const ctx=canvas.getContext("2d");
    if(!ctx) throw Error("Canvas tidak didukung");
    const sheet=new Image();
    await new Promise((ok,fail)=>{
      sheet.onload=ok;sheet.onerror=fail;sheet.src="assets/langkah.webp?v=1";
    });
    const {width,height,scale,foot}=world.atlas;
    return people=>{
      ctx.setTransform(canvas.width/1000,0,0,canvas.height/365,0,0);
      ctx.clearRect(0,0,1000,365);
      people.sort((a,b)=>a.z-b.z);
      ctx.save();
      ctx.beginPath();ctx.rect(0,0,382,365);ctx.rect(787,0,213,365);ctx.clip();
      let behind=true;
      for(const p of people) {
        if(p.z>=0 && behind){ctx.restore();behind=false}
        const k=19.85*p.distance*p.size/scale;
        ctx.globalAlpha=.24;
        ctx.beginPath();ctx.ellipse(p.u+6*k,p.v+2*k,17*k,4*k,.13,0,world.tau);
        ctx.fillStyle="#4f1e18";ctx.fill();
        ctx.globalAlpha=Math.min(1,.36+.62*p.tone);
        ctx.drawImage(sheet,width*p.view,height*p.pose,width,height,
          p.u-width*k/2,p.v-foot*k,width*k,height*k);
      }
      if(behind)ctx.restore();
      ctx.globalAlpha=1;
    };
  }

  async function start(){
    const crowd=world.group();
    let canvas=layer, draw, frame=0, clock=0, previous=null;
    const reduce=window.matchMedia("(prefers-reduced-motion: reduce)");
    let shown=!("IntersectionObserver" in window);
    function paint(){draw(world.scene(crowd,clock))}
    function fit(){
      const w=picture.clientWidth,h=picture.clientHeight;
      if(!w||!h||!draw) return;
      const [px,py]=getComputedStyle(picture).objectPosition.split(/\s+/).map(n=>parseFloat(n)/100);
      const {scale,left,top}=world.layout(w,h,px,py);
      const resolution=Math.min(1.45,Math.max(.64,scale*Math.min(2,window.devicePixelRatio||1)));
      canvas.width=Math.round(1000*resolution);canvas.height=Math.round(365*resolution);
      Object.assign(canvas.style,{width:1000*scale+"px",height:365*scale+"px",left:left+"px",top:top+"px"});
      paint();
      canvas.classList.add("siap");
    }
    function advance(t){
      if(previous===null) previous=t;
      const elapsed=t-previous;
      if(elapsed>=32) {
        clock+=Math.min(elapsed,85)/1000;
        previous=t;paint();
      }
      frame=requestAnimationFrame(advance);
    }
    function sync(){
      const run=!reduce.matches && shown && !document.hidden && !envelope?.open && draw;
      if(run && !frame) frame=requestAnimationFrame(advance);
      if(!run && frame){cancelAnimationFrame(frame);frame=0;previous=null}
    }
    async function useLite(){
      draw=null;sync();
      const other=canvas.cloneNode(false);
      canvas.replaceWith(other);canvas=other;
      draw=await rendererLite(canvas);
      fit();sync();
    }
    function unavailable(){canvas.hidden=true}
    try{
      const gl=canvas.getContext("webgl2",{alpha:true,antialias:true,powerPreference:"low-power"});
      if(!gl) throw Error("WebGL 2");
      draw=rendererGL(gl,crowd.length);
      canvas.addEventListener("webglcontextlost",()=>useLite().catch(unavailable),{once:true});
    }catch{
      try{await useLite()}catch{unavailable();return}
    }
    reduce.addEventListener?.("change",sync);
    document.addEventListener("visibilitychange",sync);
    window.addEventListener("resize",fit,{passive:true});
    if(envelope) new MutationObserver(sync).observe(envelope,{attributes:true,attributeFilter:["open"]});
    if("ResizeObserver" in window) new ResizeObserver(fit).observe(picture);
    if("IntersectionObserver" in window) new IntersectionObserver(([e])=>{
      shown=e.isIntersecting;sync();
    }).observe(picture.parentElement);
    fit();sync();
  }
  if(picture.complete && picture.naturalWidth) start();
  else picture.addEventListener("load",start,{once:true});
})();
