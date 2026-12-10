import fs from 'fs';
import { decodePNG } from './decode.mjs';
const Z=12, CX=2973, CY=1675, TX=3, TY=3, T=256;
const W=TX*T, H=TY*T;
const big=new Float32Array(W*H);
for(let ty=0;ty<TY;ty++)for(let tx=0;tx<TX;tx++){
  const img=decodePNG(fs.readFileSync(`/tmp/demtest/${Z}_${CX+tx-1}_${CY+ty-1}.png`));
  for(let y=0;y<T;y++)for(let x=0;x<T;x++){
    const i=(y*img.w+x)*img.ch;
    big[(ty*T+y)*W+(tx*T+x)] = img.data[i]*256+img.data[i+1]+img.data[i+2]/256-32768;
  }
}
// full 768 grid, downsample to 384 (2x2 avg) => 25km at 65m/px
const S=384, k=W/S;
const out=new Int16Array(S*S);
for(let j=0;j<S;j++)for(let i=0;i<S;i++){
  let s=0,c=0;
  for(let b=0;b<k;b++)for(let a=0;a<k;a++){s+=big[(j*k+b)*W+(i*k+a)];c++;}
  out[j*S+i]=Math.round(s/c);
}
let mn=1e9,mx=-1e9; for(const v of out){if(v<mn)mn=v;if(v>mx)mx=v;}
console.log('384 grid min',mn,'max',mx,'span',mx-mn);
const b64=Buffer.from(out.buffer).toString('base64');
const p='/Users/tranducquan/Working/Personal/learn-and-earn/docs/tex/kailash_range_dem.json';
fs.writeFileSync(p,JSON.stringify({N:S,base:mn,span:mx-mn,b64}));
console.log('size KB', (fs.statSync(p).size/1024).toFixed(0));
