import fs from 'fs';
import { decodePNG } from './decode.mjs';

const Z = 12, CX = 2973, CY = 1675;        // center tile
const TX = 3, TY = 3;                       // 3x3 tiles = 768px
const T = 256;
const W = TX*T, H = TY*T;
const big = new Float32Array(W*H);

for (let ty=0; ty<TY; ty++) for (let tx=0; tx<TX; tx++) {
  const f = `/tmp/demtest/${Z}_${CX+tx-1}_${CY+ty-1}.png`;
  const img = decodePNG(fs.readFileSync(f));
  for (let y=0; y<T; y++) for (let x=0; x<T; x++) {
    const i = (y*img.w + x)*img.ch;
    const e = img.data[i]*256 + img.data[i+1] + img.data[i+2]/256 - 32768;
    big[(ty*T+y)*W + (tx*T+x)] = e;
  }
}

// crop 2^9 = 512px centred on the summit -> ~16.8km
const N = 512, off = (W-N)/2;
const crop = new Float32Array(N*N);
for (let j=0;j<N;j++) for(let i=0;i<N;i++) crop[j*N+i] = big[(off+j)*W + off+i];

let mn=1e9,mx=-1e9;
for (const v of crop){ if(v<mn)mn=v; if(v>mx)mx=v; }
console.log('512 crop: min',mn.toFixed(0),'max',mx.toFixed(0),'relief',(mx-mn).toFixed(0)+'m');
console.log('km per pixel:', (16.8/N*1000).toFixed(1)+'m');

// smooth to 256 grid (average 2x2) to keep file small; keep full 512 for detail? try 256 first
const S=256;
const out=new Int16Array(S*S);
for(let j=0;j<S;j++)for(let i=0;i<S;i++){
  let s=0; for(let b=0;b<2;b++)for(let a=0;a<2;a++) s+=crop[(j*2+b)*N+(i*2+a)];
  out[j*S+i]=Math.round(s/4);
}
let mn2=1e9,mx2=-1e9;
for(const v of out){if(v<mn2)mn2=v;if(v>mx2)mx2=v;}
console.log('256 grid min',mn2,'max',mx2,'span',mx2-mn2);

const b64 = Buffer.from(out.buffer).toString('base64');
fs.writeFileSync('/Users/tranducquan/Working/Personal/learn-and-earn/docs/tex/kailash_range_dem.json',
  JSON.stringify({ N:S, base:Math.round(mn2), span:mx2-mn2, b64 }));
console.log('written size', fs.statSync('/Users/tranducquan/Working/Personal/learn-and-earn/docs/tex/kailash_range_dem.json').size);
