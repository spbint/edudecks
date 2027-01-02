import {isCalendarSample} from "./calendarSample";
import {sourceLabel} from "./integrity";
import type {Detail} from "./ReviewDesk";
import {jsPDF} from "jspdf";

async function picture(src:string){
 const image=new Image();image.src=src;await image.decode();return image;
}

// Render with the website fonts so family names and non-Latin text survive export.
export async function saveRecord({record:r,receipts}:Detail){
 const [mark,word]=await Promise.all([picture("/branding/open-turn.png"),picture("/branding/mylearna-wordmark.png")]);
 await document.fonts.ready;
 const pdf=new jsPDF({unit:"pt",format:"a4",compress:true});
 const canvas=document.createElement("canvas");canvas.width=1240;canvas.height=1754;
 const ctx=canvas.getContext("2d");if(!ctx)throw Error();
 const c=ctx, navy="#17254c", blue="#2857db", slate="#475674";
 let y=0,page=0;
 function text(value:string,x:number,top:number,size:number,weight=500,color=navy){
   c.fillStyle=color;c.font=weight+" "+size+"px Nunito, sans-serif";c.fillText(value,x,top,1060);
 }
 function header(){
   page++;c.fillStyle="white";c.fillRect(0,0,1240,1754);
   c.drawImage(mark,86,68,94,55);c.drawImage(word,195,70,228,48);
   text("GOVERNANCE    /    REVIEW RECORD",670,106,24,800,blue);
   c.fillStyle=blue;c.fillRect(86,156,1068,4);
   text(r.learner+"   ·   "+r.authority,88,211,29,700);
   text("Private pilot   /   Fictional records only",88,1666,23,700,slate);
   text("Page "+page,1020,1666,23,700,slate);y=275;
 }
 function flush(){if(page>1)pdf.addPage();pdf.addImage(canvas.toDataURL("image/jpeg",.94),"JPEG",0,0,595.28,841.89)}
 function room(n:number){if(y+n>1600){flush();header()}}
 function paragraph(content:string,size=28,weight=500,color=navy){
   const lineHeight=Math.ceil(size*1.4);
   room(weight>=700?125:lineHeight);
   for(const block of content.split("\n")){
     let line="";
     const emit=()=>{room(lineHeight);text(line,88,y,size,weight,color);y+=lineHeight;line=""};
     for(const token of block.split(/(\s+)/)){
       c.font=weight+" "+size+"px Nunito, sans-serif";
       if(line&&c.measureText(line+token).width>1050)emit();
       for(const letter of token){
         c.font=weight+" "+size+"px Nunito, sans-serif";
         if(c.measureText(line+letter).width>1050)emit();
         line+=letter;
       }
     }
     emit();
   }
   y+=14;
 }
 const end=Math.max(...r.events.filter(e=>e.action==="record").map(e=>e.version));
 if(!Number.isFinite(end))throw Error();
 header();
 paragraph("Completed evidence reviews",46,800);
 paragraph("Issued "+new Date().toISOString().slice(0,10)+"   ·   Reference "+r.id,22,500,slate);
 paragraph("This record documents the submitted evidence and officer findings. Registration is decided separately. Fingerprints refer to the stored revisions, not this PDF or the authorship of uploads. Attached PDFs are listed separately.",25,500,slate);
 for(const e of r.events.filter(e=>e.version<=end)){
   const d=e.data;
   if(e.action==="request"&&e.version>1){flush();header()}
   paragraph(e.role.toUpperCase()+"   /   "+new Date(e.at).toISOString().slice(0,16).replace("T"," ")+" UTC   /   REVISION "+e.version,22,800,blue);
   const seal=r.seals?.[e.version];
   paragraph(seal?"Stored revision verified at export · SHA-256 "+seal:"Earlier revision · no integrity fingerprint",20,500,slate);
   if(e.action==="request"){paragraph(d.focus+"   ·   Due "+d.due,32,800);paragraph(d.prompt)}
   else if(e.action==="submit"||(e.action==="reply"&&d.samples)){
     paragraph(sourceLabel(receipts[e.version]?.integrity),22,500,slate);
     paragraph(e.action==="reply"?"Guardian reply":"Guardian statement",30,800);paragraph(d.statement||d.text);
     for(const sample of d.samples){paragraph(sample.title+"   ·   "+(isCalendarSample(sample.body)?"Planned ":"")+sample.observed_on,28,700);paragraph(sample.body)}
     for(const [i,file] of (receipts[e.version]?.files??[]).entries()){
       paragraph("Attachment "+(i+1)+"   ·   "+file.kind.toUpperCase()+"   ·   SHA-256 "+file.digest,21,500,slate);
       if(file.kind==="png"){
         const img=await picture("data:image/png;base64,"+file.content);
         const scale=Math.min(980/img.width,540/img.height,1);
         room(img.height*scale+32);c.drawImage(img,88,y,img.width*scale,img.height*scale);y+=img.height*scale+48;
       }
     }
   }else if(e.action==="record"){
     paragraph(d.finding==="sufficient"?"Evidence sufficient":"Discuss at next visit",34,800,blue);paragraph(d.reason);
   }else{paragraph(e.action==="question"?"Officer question":"Guardian reply",29,700);paragraph(d.text)}
 }
 flush();pdf.save("MyLearna-review-"+end+".pdf");
}
