import fs from 'fs';
import zlib from 'zlib';

export function decodePNG(buf) {
  let p = 8, w=0,h=0,bitDepth=0,colorType=0, idat=[];
  while (p < buf.length) {
    const len = buf.readUInt32BE(p); const type = buf.toString('ascii', p+4, p+8);
    const data = buf.subarray(p+8, p+8+len);
    if (type === 'IHDR') { w=data.readUInt32BE(0); h=data.readUInt32BE(4); bitDepth=data[8]; colorType=data[9]; }
    else if (type === 'IDAT') idat.push(data);
    else if (type === 'IEND') break;
    p += 12 + len;
  }
  if (bitDepth !== 8) throw new Error('bitDepth '+bitDepth);
  const ch = colorType===6?4:colorType===2?3:colorType===0?1:colorType===4?2:0;
  if (!ch) throw new Error('colorType '+colorType);
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = w*ch, out = Buffer.alloc(w*h*ch);
  let rp = 0;
  for (let y=0; y<h; y++) {
    const ft = raw[rp++]; const line = raw.subarray(rp, rp+stride); rp += stride;
    const o = y*stride, prev = (y-1)*stride;
    for (let x=0; x<stride; x++) {
      const a = x>=ch ? out[o+x-ch] : 0;
      const b = y>0 ? out[prev+x] : 0;
      const c = (x>=ch && y>0) ? out[prev+x-ch] : 0;
      let v = line[x];
      if (ft===1) v+=a; else if (ft===2) v+=b; else if (ft===3) v+=((a+b)>>1);
      else if (ft===4) { const pp=a+b-c, pa=Math.abs(pp-a), pb=Math.abs(pp-b), pc=Math.abs(pp-c);
        v += (pa<=pb&&pa<=pc)?a:(pb<=pc)?b:c; }
      out[o+x] = v & 255;
    }
  }
  return { w, h, ch, data: out };
}
