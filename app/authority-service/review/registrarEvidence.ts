// Read-only evidence. Require both registered editions before showing a comparison.
type Reference={source_id:string;version:number;url:string};
export const comparisons=[
 [
  "AU-TAS-ASSURANCE-KB",
  1,
  "https://oer.tas.gov.au/wp-content/uploads/2025/07/VD4228-Office-of-the-Education-Registrar_NEW-Registration_FINAL.pdf",
  "AU-TAS-1",
  1,
  "https://www.legislation.tas.gov.au/view/whole/html/current/act-2016-051",
  "Section 67 addresses registration. Check the guide’s current workflow, attachments and filing route separately."
 ],
 [
  "AU-TAS-ASSURANCE-KB",
  1,
  "https://oer.tas.gov.au/wp-content/uploads/2025/07/VD4228-Office-of-the-Education-Registrar_NEW-Registration_FINAL.pdf",
  "AU-TAS-P1-ACT-KB",
  1,
  "https://www.legislation.tas.gov.au/view/whole/html/inforce/current/act-2016-051",
  "Sections 67–75 and 85 support the legal framework. They do not reproduce the Registrar’s application guide."
 ],
 [
  "AU-TAS-ASSURANCE-KB",
  1,
  "https://oer.tas.gov.au/wp-content/uploads/2025/07/VD4228-Office-of-the-Education-Registrar_NEW-Registration_FINAL.pdf",
  "AU-TAS-P1-STANDARDS-KB",
  1,
  "https://www.legislation.tas.gov.au/view/whole/html/inforce/current/sr-2017-042",
  "Schedule 1 addresses standards. The application procedure needs the OER guide."
 ],
 [
  "GB-ENG-7",
  1,
  "https://www.legislation.gov.uk/ukpga/2026/21/section/38",
  "GB-ENG-6",
  1,
  "https://www.gov.uk/home-education",
  "General home education advice cannot confirm section 38 commencement, transitional provisions or territorial scope."
 ],
 [
  "GB-NIR-KB",
  2,
  "https://www.eani.org.uk/parents/other-help-for-parents/educating-your-child-at-home",
  "GB-NIR-DE-KB",
  1,
  "https://www.education-ni.gov.uk/articles/elective-home-education",
  "Department overview only. Confirm the Education Authority’s operational steps and local contact details separately."
 ],
 [
  "US-AZ-KB",
  2,
  "https://www.azleg.gov/viewdocument/?docName=http%3A%2F%2Fwww.azleg.gov%2Fars%2F15%2F00802.htm",
  "US-AZ-ROUTE-KB",
  1,
  "https://www.azleg.gov/viewdocument/?docName=http%3A%2F%2Fwww.azleg.gov%2Fars%2F15%2F00828.htm",
  "Section 15-828 covers identity evidence. Use §15-802 for attendance, exemptions and the affidavit."
 ],
 [
  "US-HI-FILING-KB",
  1,
  "https://hawaiipublicschools.org/wp-content/uploads/FAQ-02-2026.pdf",
  "US-HI-ASSURANCE-KB",
  1,
  "https://hawaiipublicschools.org/wp-content/uploads/FAQ-DOE-02-2026.pdf",
  "Strong candidate. The February 2026 DOE FAQ, page 1, covers Form 4140 and the letter option. Compare school type, delivery and revision with the missing FAQ before nomination."
 ],
 [
  "US-HI-FILING-KB",
  1,
  "https://hawaiipublicschools.org/wp-content/uploads/FAQ-02-2026.pdf",
  "US-HI-KB",
  2,
  "https://hawaiipublicschools.org/enrolling-in-school/homeschool/",
  "Department overview. Cross-check the February FAQ for filing details, school type and forms."
 ],
 [
  "US-KY-FILING-KB",
  1,
  "https://www.education.ky.gov/comm/newtoKY/Pages/Kentucky-Enrollment-Requirements.aspx",
  "US-KY-KB",
  2,
  "https://apps.legislature.ky.gov/law/Statutes/statute.aspx?id=3644",
  "Compare KRS 159.160 with the records provision. A notification rule alone cannot verify ongoing attendance and recordkeeping."
 ],
 [
  "US-NY-9",
  1,
  "https://www.nysed.gov/nonpublic-schools/home-instruction",
  "US-NY-11",
  1,
  "https://www.schools.nyc.gov/docs/default-source/default-document-library/home-schooling-quarterly-report.pdf#page=1",
  "NYC reporting template only. It cannot establish statewide instruction requirements or the current regulation."
 ],
 [
  "US-NY-QA-KB",
  1,
  "https://www.nysed.gov/nonpublic-schools/home-instruction-questions-and-answers",
  "US-NY-11",
  1,
  "https://www.schools.nyc.gov/docs/default-source/default-document-library/home-schooling-quarterly-report.pdf#page=1",
  "NYC reporting template only. It cannot answer statewide exceptions, assessment options or reporting questions."
 ],
 [
  "US-SD-KB",
  2,
  "https://sdlegislature.gov/api/Statutes/13-27.html?all=true",
  "US-SD-ROUTE-KB",
  1,
  "https://doe.sd.gov/oatq/documents/AltInstNotif-Form-26.pdf",
  "Notification form only. Confirm the full chapter, including any exceptions and enforcement provisions."
 ]
] as const;
export function coverage(x:Reference,y?:Reference){
 return comparisons.find(([id,v,url,alt,av,au])=>x.source_id===id&&x.version===v&&x.url===url&&y?.source_id===alt&&y.version===av&&y.url===au)?.[6];
}
const events=[
 [
  "US-VA-KB",
  2,
  97,
  "https://law.lis.virginia.gov/vacode/title22.1/chapter14/section22.1-254.1/",
  "titute a comprehensive list of such chapters and may exclude chapters whose provisions have expired. Virginia Law Library The Code of Virginia, Constitution of Virginia, Charters, Authorities, Compacts and Uncodified Acts are available in both PDF and CSV formats. Helpful Resources Virginia Code Commission Virginia Register of Regulations U.S. Constitution For Developers The Virginia Law website data is available via a web service.",
  "titute a comprehensive list of such chapters and may exclude chapters whose provisions have expired."
 ],
 [
  "AU-SA-PLAN-KB",
  1,
  99,
  "https://www.sa.gov.au/topics/education-and-learning/schools/alternative-schooling/home-education",
  "ation-and-learning/schools/alternative-schooling/home-education Last Updated: 10/03/26 Printed on: 21/12/26 Copyright statement: SA.GOV.AU is licensed under a Creative Commons Attribution 4.0 Licence. ",
  "ation-and-learning/schools/alternative-schooling/home-education Last Updated: 10/03/26 Printed on: 22/12/26 Copyright statement: SA.GOV.AU is licensed under a Creative Commons Attribution 4.0 Licence. "
 ],
 [
  "US-NY-10",
  1,
  104,
  "https://www.schools.nyc.gov/enrollment/enrollment-help/home-schooling",
  "meschool@schools.nyc.gov Call Us Call Monday-Friday, 8am-4pm at 718 935 2343 Other Ways to Graduate Enrollment Forms Family Welcome Centers Home Schooling Meeting Student Needs New Students Transfers Free Student Meals See what's on the menu Transportation See Transportation Overview",
  "meschool@schools.nyc.gov Call Us Call Monday-Friday, 8am-4pm at 718 935 2343 Other Ways to Graduate Free Student Meals See what's on the menu Transportation See Transportation Overview"
 ],
 [
  "US-NY-10",
  1,
  106,
  "https://www.schools.nyc.gov/enrollment/enrollment-help/home-schooling",
  "meschool@schools.nyc.gov Call Us Call Monday-Friday, 8am-4pm at 718 935 2343 Other Ways to Graduate Free Student Meals See what's on the menu Transportation See Transportation Overview",
  "meschool@schools.nyc.gov Call Us Call Monday-Friday, 8am-4pm at 718 935 2343 Other Ways to Graduate Enrollment Forms Family Welcome Centers Home Schooling Meeting Student Needs New Students Transfers Free Student Meals See what's on the menu Transportation See Transportation Overview"
 ],
 [
  "US-VA-KB",
  2,
  110,
  "https://law.lis.virginia.gov/vacode/title22.1/chapter14/section22.1-254.1/",
  "435 ; 1999, cc. 488 , 552 ; 2005, c. 377 ; 2006, cc. 562 , 567 , 911 , 932 ; 2008, cc. 364 , 553 ; 2012, cc. 547 , 587 ; 2015, cc. 567 , 590 , 592 ; 2016, c. 640 ; 2017, cc. 302 , 334 ; 2018, c. 516 ; 2022, c. 355 . The chapters of the acts of assembly referenced in the historical citation at the end of this section may not constitute a comprehensive list of such chapters and may exclude chapters whose provisions have expired.",
  "e a comprehensive list of such chapters and may exclude chapters whose provisions have expired. Virginia Law Library The Code of Virginia, Constitution of Virginia, Charters, Authorities, Compacts and Uncodified Acts are available in both PDF and CSV formats. Helpful Resources Virginia Code Commission Virginia Register of Regulations U.S. Constitution For Developers The Virginia Law website data is available via a web service."
 ]
] as const;
const briefs=[
 [
  "US-VA-KB",
  "Virginia",
  "Run 97 removed 335 footer characters after the 7,180-character section and history. Run 110 restored the exact run 31 fingerprint.",
  "Compare §22.1-254.1 B and C, including notice, evidence of progress and exceptions. Record separate findings for runs 97 and 110."
 ],
 [
  "AU-SA-PLAN-KB",
  "South Australia",
  "Only the printed date changed from 21 to 22 December. Last Updated remained 10 March 2026. Run 109 matched run 99.",
  "Check the application, plan and renewal links against department guidance. Keep the separate AU-SA-KB access failure open."
 ],
 [
  "US-NY-10",
  "New York City",
  "Run 104 removed 100 navigation characters. Run 106 restored the exact run 1 fingerprint.",
  "Compare the district filing route, IHIP, quarterly reports and assessments. Record both events separately. The statewide §100.10 currency issue remains open."
 ]
] as const;
export function briefing(x:Reference,event:{source_id:string;version:number;run_id:number;previous_excerpt:string|null;revised_excerpt:string|null}){
 if(!events.some(([id,v,run,url,before,after])=>x.source_id===id&&x.version===v&&x.url===url&&
   event.source_id===id&&event.version===v&&event.run_id===run&&event.previous_excerpt===before&&event.revised_excerpt===after))return;
 return briefs.find(([id])=>id===x.source_id);
}

