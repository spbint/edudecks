"use client";
import {useState} from "react";
import {MEDIA_TIER_CATALOG,formatMediaStorageBytes,type SupportedMediaDisplayCurrency} from "@/lib/clean/entitlements/mediaTierCatalog";
import {FREE_EVIDENCE_MEDIA_ALLOWANCE_BYTES} from "@/lib/clean/entitlements/evidenceMedia";

const available=MEDIA_TIER_CATALOG.filter(t=>t.availableForPurchase);
const currencies=Array.from(new Set(available.flatMap(t=>Object.keys(t.displayPrices)))) as SupportedMediaDisplayCurrency[];
export function StorageComparison(){
 const [currency,select]=useState<SupportedMediaDisplayCurrency>(currencies[0]);
 const [amount,edit]=useState("");
 const bytes=Number(amount)*1024*1024;
 const valid=amount!==""&&Number.isFinite(bytes)&&bytes>=0;
 const first=available.filter(t=>t.displayPrices[currency]&&t.quotaBytes>=bytes).sort((a,b)=>a.quotaBytes-b.quotaBytes)[0];
 return <details style={{marginTop:14,color:"#17204b"}}>
  <summary style={{cursor:"pointer",fontWeight:750,paddingBlock:10}}>Compare storage for one learning year</summary>
  <p>Estimate your family’s total media needs, including existing photos. Each option shows the full allowance.</p>
  <label style={{display:"grid",gap:6}}>Catalogue currency
   <select style={{padding:10,font:"inherit"}} value={currency} onChange={e=>select(e.target.value as SupportedMediaDisplayCurrency)}>
    {currencies.map(code=><option key={code}>{code}</option>)}
   </select>
  </label>
  <ul style={{paddingLeft:18,lineHeight:1.8}}>
   <li>{formatMediaStorageBytes(FREE_EVIDENCE_MEDIA_ALLOWANCE_BYTES)} · Free</li>
   {available.filter(t=>t.displayPrices[currency]).map(t=><li key={t.key}>{t.allowanceLabel} · {t.displayPrices[currency]?.label}</li>)}
  </ul>
  <label style={{display:"grid",gap:6}}>Estimated total media (MB)
   <input type="number" min="0" step="any" inputMode="decimal" style={{minWidth:0,width:"100%",padding:10,font:"inherit",boxSizing:"border-box"}} value={amount} onChange={e=>edit(e.target.value)}/>
  </label>
  <p role="status">{amount===""?"Enter an estimate to check the smallest listed allowance that fits.":!valid?"Enter zero or a positive amount.":bytes<=FREE_EVIDENCE_MEDIA_ALLOWANCE_BYTES?"The free family allowance covers this estimate.":first?first.allowanceLabel+" covers this estimate.":"This exceeds the largest listed allowance in this currency."}</p>
  <small>1 GB = 1,024 MB. Check availability and the final price in your account. This comparison makes no changes to your plan.</small>
 </details>;
}
