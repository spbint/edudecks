import {visible} from "./monitor.mjs";
// Candidate evidence only. Never add these addresses to the primary redirect allowlist.
const pins = [
  {
    "id": "GB-SCT-KB",
    "j": "GB-SCT",
    "url": "https://www.gov.scot/publications/home-education-guidance-2/pages/3/",
    "v": 2,
    "pdf": "https://www.gov.scot/binaries/content/documents/govscot/publications/advice-and-guidance/2025/01/home-education-guidance-2/documents/home-education-guidance/home-education-guidance/govscot%253Adocument/home-education-guidance.pdf",
    "expected": "39ffd8de93f6d62f963e86c915c7c073c9c9365cd03cc404f60954688cb9bcc2"
  },
  {
    "id": "GB-SCT-CONTACT-KB",
    "j": "GB-SCT",
    "url": "https://www.gov.scot/publications/home-education-guidance-2/pages/4/",
    "v": 1,
    "pdf": "https://www.gov.scot/binaries/content/documents/govscot/publications/advice-and-guidance/2025/01/home-education-guidance-2/documents/home-education-guidance/home-education-guidance/govscot%253Adocument/home-education-guidance.pdf",
    "expected": "39ffd8de93f6d62f963e86c915c7c073c9c9365cd03cc404f60954688cb9bcc2"
  },
  {
    "id": "US-CT-ROUTE-KB",
    "j": "US-CT",
    "url": "https://www.cga.ct.gov/2026/act/Pa/pdf/2026PA-00037-R00HB-05468-PA.PDF",
    "v": 1,
    "pdf": "https://prdext2.cga.ct.gov/2026/ACT/PA/PDF/2026PA-00037-R00HB-05468-PA.PDF",
    "expected": "14e78ca905a902612a9310ec6d0e8ca41220fa59316ac473c78cd800db86d3ef"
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
  },
  {
    "id": "AU-NT-PROGRAM-KB",
    "j": "AU-NT",
    "url": "https://nt.gov.au/learning/primary-and-secondary-students/home-education",
    "v": 1,
    "pdf": "https://nt.gov.au/__data/assets/pdf_file/0007/1564729/exemplar-self-developed-home-education-curriculum-yr4.PDF"
  },
  {
    "id": "US-TN-ROUTE-KB",
    "j": "US-TN",
    "url": "https://www.tn.gov/content/dam/tn/education/nonpublic/Intent_to_Home_School_Form_updated.pdf",
    "v": 1,
    "pdf": "https://www.tn.gov/content/dam/tn/education/nonpublic/hm_sch_intent_to_home_school.pdf",
    "expected": "8823e513db90c057d282995cba5642f29c8909bdae7eddbcce74666d3c834f8f"
  },
  {
    "id": "US-WI-STATUTE-KB",
    "j": "US-WI",
    "url": "https://docs.legis.wisconsin.gov/statutes/statutes/118/165",
    "v": 1,
    "pdf": "https://docs.legis.wisconsin.gov/statutes/statutes/118.pdf",
    "expected": "336fd305081a22db169a2b57905c75c4290c716e70a9d4918a45419834820cf2"
  },
  {
    "id": "US-WI-KB",
    "j": "US-WI",
    "v": 2,
    "url": "https://dpi.wi.gov/sites/default/files/imce/parental-education-options/Home-Based/home-faq-2022-9.pdf",
    "page": "https://dpi.wi.gov/parental-education-options/home-based",
    "markers": [
      "pi-1206",
      "875 hours",
      "frequently asked questions"
    ]
  },
  {
    "id": "US-CA-ROUTE-KB",
    "j": "US-CA",
    "v": 1,
    "url": "https://www.cde.ca.gov/Sp/ps/affidavit.asp",
    "page": "https://www3.cde.ca.gov/psa/",
    "markers": [
      "private school affidavit",
      "2026-27",
      "education code"
    ]
  },
  {
    "id": "US-CA-KB",
    "j": "US-CA",
    "v": 2,
    "url": "https://www.cde.ca.gov/SP/PS/schoolingathomefaq.asp",
    "page": "https://www.cde.ca.gov/sp/ps/homeschool.asp",
    "markers": [
      "schooling at home",
      "private school affidavit",
      "curriculum"
    ]
  },
  {
    "j": "US-WI",
    "url": "https://dpi.wi.gov/sites/default/files/imce/parental-education-options/Home-Based/home-faq-2022-9.pdf",
    "id": "US-WI-KB",
    "v": 2,
    "docx": "https://dpi.wi.gov/media/27643/download?inline",
    "expected": "f1fa53ba24f6000c0d48a1156007efb0cf6d3d99df945c852ba335613eb674be"
  },
  {
    "id": "US-DE-KB",
    "j": "US-DE",
    "v": 2,
    "url": "https://education.delaware.gov/families/k12/homeschools-and-private-schools/annual-reporting/",
    "page": "https://delcode.delaware.gov/title14/c027/sc01/",
    "markers": [
      "2704",
      "july 31",
      "september 30",
      "statement of pupil enrollment"
    ]
  },
  {
    "id": "GB-NIR-KB",
    "j": "GB-NIR",
    "v": 2,
    "url": "https://www.eani.org.uk/parents/other-help-for-parents/educating-your-child-at-home",
    "page": "https://www.legislation.gov.uk/nisi/1986/594/article/45",
    "markers": [
      "45.",
      "efficient full-time education",
      "special educational needs"
    ]
  },
  {
    "id": "US-WI-KB",
    "v": 2,
    "j": "US-WI",
    "url": "https://dpi.wi.gov/sites/default/files/imce/parental-education-options/Home-Based/home-faq-2022-9.pdf",
    "pdf": "https://docs.legis.wisconsin.gov/statutes/statutes/115.pdf",
    "expected": "4f3cdf414d6d9e052941e0d1c378a0ff95a475c7ed0746ca333d43ade781236a"
  },
  {
    "id": "AU-NT-KB",
    "j": "AU-NT",
    "v": 2,
    "url": "https://service.nt.gov.au/services/education-training/apply-home-education",
    "pdf": "https://legislation.nt.gov.au/api/sitecore/Act/PDF?id=11772",
    "expected": "53ef80c7749cc3cc1721eee13399f124ff3af69244d53b04bbe36ba39eb189f1"
  },
  {
    "id": "AU-NT-PROGRAM-KB",
    "j": "AU-NT",
    "v": 1,
    "url": "https://nt.gov.au/learning/primary-and-secondary-students/home-education",
    "pdf": "https://legislation.nt.gov.au/api/sitecore/Act/PDF?id=11772",
    "expected": "53ef80c7749cc3cc1721eee13399f124ff3af69244d53b04bbe36ba39eb189f1"
  },
  {
    "id": "AU-SA-KB",
    "j": "AU-SA",
    "v": 2,
    "url": "https://www.education.sa.gov.au/students/curriculum-and-learning/home-education",
    "pdf": "https://www.legislation.sa.gov.au/_legislation-documents/lz/c/a/education-and-childrens-services-act-2019/current/2019.19.auth.pdf",
    "expected": "3023a2ee79b53356d747593982d72d9aeec59b184727d7f66a3caffe2c825109"
  },
  {
    "id": "US-HI-FILING-KB",
    "j": "US-HI",
    "v": 1,
    "url": "https://hawaiipublicschools.org/wp-content/uploads/FAQ-02-2026.pdf",
    "pdf": "https://hawaiipublicschools.org/wp-content/uploads/Homeschool-Guidelines.pdf",
    "expected": "ac739048e9a531e20d5b5d846bab1c2c47e8d85d55aed79d2ff1aedd6b74db8b"
  },
  {
    "id": "US-HI-FILING-KB",
    "j": "US-HI",
    "v": 1,
    "url": "https://hawaiipublicschools.org/wp-content/uploads/FAQ-02-2026.pdf",
    "pdf": "https://boe.hawaii.gov/wp-content/uploads/2024/07/12-Compulsory-Attendance-Exceptions.pdf",
    "expected": "0bee7ce6fdb97251febc1a0d8f539a483d0adb011fb53ff9be12d5ccc0c40c8c"
  },
  {
    "id": "GB-NIR-KB",
    "j": "GB-NIR",
    "v": 2,
    "url": "https://www.eani.org.uk/parents/other-help-for-parents/educating-your-child-at-home",
    "page": "https://www.education-ni.gov.uk/publications/form-sa1-removal-pupil-registration",
    "markers": [
      "sa1",
      "removal of pupil",
      "register"
    ]
  }
];

async function probe(url, request, markers, docx) {
 const media=docx?/^application\/(?:vnd\.openxmlformats-officedocument\.wordprocessingml\.document|octet-stream)(?:;|$)/i:markers?/^text\/html(?:;|$)/i:/^application\/pdf(?:;|$)/i;
 try {
  const response=await request(url,{redirect:"error",signal:AbortSignal.timeout(8500),
   headers:{"User-Agent":"MyLearna-Governance/1.0 (public education source monitoring)"}});
  if(response.status!==200 || !media.test(response.headers.get("content-type")||"") || !response.body){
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
  if(markers){
   const text=visible(decode(bytes)).toLowerCase();
   if(text.length<350 || /access denied|captcha|page not found|verify you are human|request rejected|just a moment/.test(text.slice(0,650)) ||
      !markers.every(m=>text.includes(m)))return {status:"Manual check required"};
   const hash=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(text));
   return {status:"Page markers found",bytes:size,textSha256:Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,"0")).join("")};
  }
  // Treat DOCX as opaque bytes. Only an exact match to the offline reviewed archive is meaningful.
  if(docx){
   if(size<1024||bytes[0]!==80||bytes[1]!==75||bytes[2]!==3||bytes[3]!==4)return {status:"Unexpected format"};
  }else if(size<1024 || decode(bytes.slice(0,5))!=="%PDF-" || !/%%EOF\s*$/.test(decode(bytes.slice(-2048))))
   return {status:"Invalid PDF envelope"};
  const digest=new Uint8Array(await crypto.subtle.digest("SHA-256",bytes));
  return {status:"Candidate only",bytes:size,sha256:Array.from(digest,b=>b.toString(16).padStart(2,"0")).join("")};
 }catch{return {status:"Unavailable"}}
}

// Response diagnostics only. No data goes to the primary record RPC or release controls.
export async function evidence(sources,request=fetch,separate=false){
 const checks=new Map();
 return Promise.all(pins.filter(p=>!(separate && references.has(p)) && sources.some(s=>s.source_id===p.id&&s.jurisdiction===p.j&&
  s.version===p.v&&s.url===p.url)).map(async p=>{
   const target=p.page??p.docx??p.pdf;
   if(!checks.has(target))checks.set(target,probe(target,request,p.markers,p.docx));
   const result=await checks.get(target);
   const comparison=result.textSha256?"Markers only":!result.sha256?"Unavailable":!p.expected?"Uncompared":
    result.sha256===p.expected?"Same bytes":"Edition differs";
   return {id:p.id,version:p.v,...(p.page?{page:p.page}:p.docx?{docx:p.docx}:{pdf:p.pdf}),...result,comparison};
 }));
}

// Separate staging records only. A different edition is unavailable for nomination
// until a human compares the document. Never return a primary source's ID.
const references=new Map([
 [pins.find(p=>p.id==="US-CT-ROUTE-KB"&&p.pdf),"US-CT-PA26-37-P22"],
 [pins.find(p=>p.id==="US-WI-KB"&&p.docx),"US-WI-DPI-FAQ-P22"]
]);
export async function inspectReference(s,request=fetch){
 const row={source_id:s.source_id,jurisdiction:s.jurisdiction,version:s.version};
 const pin=[...references].find(([p,id])=>id===s.source_id&&s.version===1&&s.jurisdiction===p.j&&s.url===(p.docx||p.pdf))?.[0];
 if(!pin?.expected)return {...row,detail:"Unapproved address"};
 const r=await probe(s.url,request,undefined,pin.docx);
 if(!r.sha256)return {...row,detail:r.status};
 if(r.sha256!==pin.expected)return {...row,detail:"Edition differs. Check publisher document."};
 return {...row,digest:r.sha256,body:(pin.docx?"DOCX ":"PDF ")+r.sha256,detail:"Matched publisher copy. Independent review required.",urgent:true};
}
