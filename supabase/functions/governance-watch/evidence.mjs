// Candidate evidence only. Never add these addresses to the primary redirect allowlist.
const pins = [
  {
    "id": "GB-SCT-KB",
    "j": "GB-SCT",
    "url": "https://www.gov.scot/publications/home-education-guidance-2/pages/3/",
    "v": 2,
    "pdf": "https://www.gov.scot/binaries/content/documents/govscot/publications/advice-and-guidance/2025/01/home-education-guidance-2/documents/home-education-guidance/home-education-guidance/govscot%253Adocument/home-education-guidance.pdf"
  },
  {
    "id": "GB-SCT-CONTACT-KB",
    "j": "GB-SCT",
    "url": "https://www.gov.scot/publications/home-education-guidance-2/pages/4/",
    "v": 1,
    "pdf": "https://www.gov.scot/binaries/content/documents/govscot/publications/advice-and-guidance/2025/01/home-education-guidance-2/documents/home-education-guidance/home-education-guidance/govscot%253Adocument/home-education-guidance.pdf"
  },
  {
    "id": "US-CT-ROUTE-KB",
    "j": "US-CT",
    "url": "https://www.cga.ct.gov/2026/act/Pa/pdf/2026PA-00037-R00HB-05468-PA.PDF",
    "v": 1,
    "pdf": "https://prdext2.cga.ct.gov/2026/ACT/PA/PDF/2026PA-00037-R00HB-05468-PA.PDF"
  },
  {
    "id": "AU-NT-KB",
    "j": "AU-NT",
    "url": "https://service.nt.gov.au/services/education-training/apply-home-education",
    "v": 2,
    "pdf": "https://nt.gov.au/__data/assets/pdf_file/0020/227270/home-education-application-form.pdf"
  },
  {
    "id": "US-MS-KB",
    "j": "US-MS",
    "url": "https://mdek12.org/ocsa/home-school/",
    "v": 2,
    "pdf": "https://mdek12.org/wp-content/uploads/sites/12/2026/09/Certificate-of-Enrollment-09.17.2026.pdf"
  },
  {
    "id": "US-TN-KB",
    "j": "US-TN",
    "url": "https://www.tn.gov/content/dam/tn/education/nonpublic/Frequently_Asked_Questions_Home_School.pdf",
    "v": 2,
    "pdf": "https://comptroller.aem.extglb.tn.gov/content/dam/tn/education/nonpublic/Home_School_FAQ.pdf"
  }
];

async function probe(url, request) {
 try {
  const response=await request(url,{redirect:"error",signal:AbortSignal.timeout(8500),
   headers:{"User-Agent":"MyLearna-Governance/1.0 (public education source monitoring)"}});
  if(response.status!==200 || !/^application\/pdf(?:;|$)/i.test(response.headers.get("content-type")||"") || !response.body){
   await response.body?.cancel();
   return {status:response.status===200?"Unexpected format":"HTTP "+response.status};
  }
  let size=0;
  const chunks=[];
  for await(const chunk of response.body){
   size+=chunk.length;
   if(size>5000000)return {status:"Oversize"};
   chunks.push(chunk);
  }
  const bytes=new Uint8Array(size);
  let pos=0;
  for(const c of chunks){bytes.set(c,pos);pos+=c.length}
  const decode=b=>new TextDecoder().decode(b);
  if(size<1024 || decode(bytes.slice(0,5))!=="%PDF-" || !/%%EOF\s*$/.test(decode(bytes.slice(-2048))))
   return {status:"Invalid PDF envelope"};
  const digest=new Uint8Array(await crypto.subtle.digest("SHA-256",bytes));
  return {status:"Candidate only",bytes:size,sha256:Array.from(digest,b=>b.toString(16).padStart(2,"0")).join("")};
 }catch{return {status:"Unavailable"}}
}

// Response diagnostics only. No data goes to the primary record RPC or release controls.
export async function evidence(sources,request=fetch){
 const checks=new Map();
 return Promise.all(pins.filter(p=>sources.some(s=>s.source_id===p.id&&s.jurisdiction===p.j&&
  s.version===p.v&&s.url===p.url)).map(async p=>{
   if(!checks.has(p.pdf))checks.set(p.pdf,probe(p.pdf,request));
   return {id:p.id,version:p.v,pdf:p.pdf,...await checks.get(p.pdf)};
 }));
}
