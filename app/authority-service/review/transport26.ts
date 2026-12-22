// Historical observations only. No eligibility, freshness or approval side effects.
const checks=[
  {id:"GB-SCT-CONTACT-KB",url:"https://www.gov.scot/publications/home-education-guidance-2/pages/4/",v:1,hash:"696351887555040d0e17e33797ca34af14e853ed0af381693d3b49e3f3b0ed3e"},
  {id:"GB-SCT-KB",url:"https://www.gov.scot/publications/home-education-guidance-2/pages/3/",v:2,hash:"2728a11960fd97469f7661ece97f909c0cd8952b6adf32bdb4079aacb19ec2af"},
  {
    "id": "US-CT-ROUTE-KB",
    "url": "https://www.cga.ct.gov/2026/act/Pa/pdf/2026PA-00037-R00HB-05468-PA.PDF",
    "v": 1,
    "hash": "14e78ca905a902612a9310ec6d0e8ca41220fa59316ac473c78cd800db86d3ef"
  },
  {
    "id": "US-NY-9",
    "url": "https://www.nysed.gov/nonpublic-schools/home-instruction",
    "v": 1,
    "hash": "53223e3df26bf2d04ca521a80da64999f27e92618381d3be3385a5b82eae9e38"
  },
  {
    "id": "US-NY-QA-KB",
    "url": "https://www.nysed.gov/nonpublic-schools/home-instruction-questions-and-answers",
    "v": 1,
    "hash": "7241b45c3dbdad9fa0e0eb093a56285c2af0441808ca0dfb0f8983604a7228b7"
  }
];
export function secondary(r:{id:string;url:string;v:number}){
 return checks.find(c=>c.id===r.id&&c.url===r.url&&c.v===r.v);
}
export const observations=[50967744421,50967819214,50967947470];
