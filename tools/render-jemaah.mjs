// Bangun ulang lembar langkah 3D untuk peramban tanpa WebGL 2.
// Proses ini terpisah dari build website dan membutuhkan FFmpeg dengan libwebp.
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import "../public/assets/jemaah.js";
const {atlas,model,poses,tau}=globalThis.Tawaf3D;
const {width:W,height:H,foot,scale,views}=atlas;
const width=views*W,height=poses*2*H,ss=2;
const pixels=new Uint8ClampedArray(width*height*4);
const stride=ss*W,depth=new Float32Array(stride*ss*H);
const rgb=new Float32Array(depth.length*3);

function render({vertices,indices},pose,view) {
  const a=view/ views*tau, c=Math.cos(a),s=Math.sin(a);
  const v=[];
  for(let k=0;k<vertices.length;k+=9) {
    const [x,y,z,nx,ny,nz,r,g,b]=vertices.subarray(k,k+9);
    const Z=x*s-z*c, X=-c*x-s*z;
    const light=Math.max(0,.39*(c*nx+s*nz)+.69*ny-.61*(s*nx-c*nz));
    const lit=.69+.35*light+.05*y;
    v.push([(W/2+scale*X)*ss,(foot+scale*(.279*Z-.962*y))*ss,
      Z+.29*y,r*(lit+.075*light)+.031,g*lit+.004,b*(lit-.073*light)+.018]);
  }
  depth.fill(-Infinity);
  for(let j=0;j<indices.length;j+=3) {
    const p=v[indices[j]], q=v[indices[j+1]], r=v[indices[j+2]];
    const x1=q[0]-p[0],x2=r[0]-p[0],y1=q[1]-p[1],y2=r[1]-p[1];
    const det=x1*y2-y1*x2;
    if(Math.abs(det)<1e-6) continue;
    const left=Math.max(0,Math.floor(Math.min(p[0],q[0],r[0])));
    const right=Math.min(stride,Math.ceil(Math.max(p[0],q[0],r[0])));
    const top=Math.max(0,Math.floor(Math.min(p[1],q[1],r[1])));
    const bottom=Math.min(ss*H,Math.ceil(Math.max(p[1],q[1],r[1])));
    for(let y=top;y<bottom;y++) for(let x=left;x<right;x++) {
      const dx=x+.5-p[0],dy=y+.5-p[1];
      const b=(dx*y2-dy*x2)/det,c=(dy*x1-dx*y1)/det,a=1-b-c;
      if(a<0||b<0||c<0)continue;
      const index=y*stride+x;
      const z=p[2]*a+q[2]*b+r[2]*c;
      if(z<depth[index]) continue;
      depth[index]=z;
      for(let k=0;k<3;k++) rgb[index*3+k]=p[k+3]*a+q[k+3]*b+r[k+3]*c;
    }
  }
  for(let y=0;y<H;y++) for(let x=0;x<W;x++) {
    let n=0,red=0,green=0,blue=0;
    for(let u=0;u<ss;u++) for(let t=0;t<ss;t++) {
      const i=(ss*y+u)*stride+ss*x+t;
      if(depth[i]===-Infinity)continue;
      red+=rgb[i*3];green+=rgb[i*3+1];blue+=rgb[i*3+2];n++;
    }
    if(!n)continue;
    const index=((pose*H+y)*width+view*W+x)*4;
    pixels[index]=255*red/n;pixels[index+1]=255*green/n;pixels[index+2]=255*blue/n;
    pixels[index+3]=255*n/(ss*ss);
  }
}
for(let p=0;p<2*poses;p++){
  const geometry=model(p>=poses,(p%poses)*tau/poses);
  for(let v=0;v<views;v++) render(geometry,p,v);
}
const file=fileURLToPath(new URL("../public/assets/langkah.webp",import.meta.url));
const proc=spawnSync("ffmpeg",["-v","error","-f","rawvideo","-pix_fmt","rgba","-s",
  width+"x"+height,"-i","-","-frames:v","1","-c:v","libwebp","-lossless","1","-y",file],
  {input:pixels,stdio:["pipe","ignore","inherit"]});
if(proc.status!==0) throw proc.error??new Error("Gagal merender posisi langkah.");
console.log(2*poses*views,"pose jemaah selesai");
