export class ReviewError extends Error {}
export type EvidenceFile={kind:"png"|"pdf";content:string;digest?:string};
export async function prepareFile(file:File):Promise<EvidenceFile>{
 if(file.type!=="application/pdf")return {kind:"png",content:await encodePhoto(file)};
 if(file.size>1048576)throw new ReviewError("Each PDF can be up to 1 MB.");
 const bytes=new Uint8Array(await file.arrayBuffer());
 if(!new TextDecoder().decode(bytes.slice(0,5)).startsWith("%PDF-")||!new TextDecoder().decode(bytes.slice(-64)).includes("%%EOF"))throw new ReviewError("Choose a valid PDF.");
 let raw="";
 for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.slice(i,i+8192));
 return {kind:"pdf",content:btoa(raw)};
}
async function encodePhoto(file:File) {
  if(!["image/png","image/jpeg","image/webp"].includes(file.type)||file.size>8*1024*1024) throw new ReviewError("Choose a PNG, JPEG or WebP up to 8 MB.");
  const photo=await createImageBitmap(file);
  try {
    const canvas=document.createElement("canvas");
    for(const edge of [1280,900,640,480,320,240]){
      const scale=Math.min(1,edge/Math.max(photo.width,photo.height));
      canvas.width=Math.max(1,Math.round(photo.width*scale));canvas.height=Math.max(1,Math.round(photo.height*scale));
      const ctx=canvas.getContext("2d");if(!ctx)break;
      ctx.drawImage(photo,0,0,canvas.width,canvas.height);
      const content=canvas.toDataURL("image/png").split(",")[1];
      if(content&&content.length<=349524)return content;
    }
    throw new ReviewError("Choose a smaller image for this review.");
  }finally{photo.close()}
}

