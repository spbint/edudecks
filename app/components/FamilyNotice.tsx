import PublicSiteShell from "./PublicSiteShell";

export default function FamilyNotice({title,intro,sections,privacy}:{
  title:string; intro:string; sections:string[][]; privacy:boolean
}) {
  return <PublicSiteShell eyebrow="Australian Homeschool · Review draft · 25 December 2026"
    heroTitle={title} heroText={intro} compactHero
    primaryCta={{href:privacy?"/terms":"/privacy",label:privacy?"Read the terms":"Read the privacy policy"}}
    secondaryCta={{href:"/contact",label:"Contact MyLearna"}}>
    <article style={{maxWidth:800,margin:"0 auto",lineHeight:1.7,color:"#17204b",overflowWrap:"anywhere"}}>
      <aside style={{background:"#fff1d6",padding:18,borderRadius:14}}>
        <strong>For review only. These drafts have no effective date.</strong> Use fictional details in this preview.
        New registrations and storage purchases are paused. The operating entity, retention schedule and final processing locations still need confirmation.
      </aside>
      <nav aria-label="On this page" style={{marginBlock:24}}>
        <strong>On this page</strong>
        <ol style={{paddingInlineStart:24}}>{sections.map(([heading],i)=><li key={heading}>
          <a style={{color:"#174f74",display:"inline-block",paddingBlock:9,textDecoration:"underline"}} href={"#part-"+(i+1)}>{heading}</a>
        </li>)}</ol>
      </nav>
      {sections.map(([heading,...paragraphs],i)=><section key={heading} id={"part-"+(i+1)} tabIndex={-1}
        style={{scrollMarginTop:155,borderTop:"1px solid #bbcbd2",paddingBlock:10}}>
        <h2 style={{fontSize:"1.4rem",lineHeight:1.3}}>{heading}</h2>
        {paragraphs.map(p=><p key={p}>{p}</p>)}
      </section>)}
      <aside style={{background:"#e8f4ee",padding:20,borderRadius:14}}>
        <strong>Contact MyLearna</strong>
        <p>Email <a style={{textDecoration:"underline",color:"#174f74"}} href="mailto:hello@mylearna.com">hello@mylearna.com</a> for a reply or an accessible copy. Start with a short description. Leave out children’s names, files, passwords and codes.</p>
        <a style={{textDecoration:"underline",color:"#174f74"}} href={privacy?"/terms":"/privacy"}>{privacy?"Terms of Use":"Privacy Policy"}</a>
      </aside>
    </article>
  </PublicSiteShell>;
}
