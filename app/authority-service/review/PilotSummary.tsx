import {pilotReconciles,type PilotTotals} from "../reporting";
import s from "./review.module.css";
import a from "./overview.module.css";

export function PilotSummary({pilot:p}:{pilot?:PilotTotals}){
 if(!p)return null;
 if(!pilotReconciles(p))return <p role="alert" className={s.alert}>Tasmania totals do not reconcile. Refresh before relying on this report.</p>;
 if(!p.total)return null;
 return <section className={s.card}>
  <h2>Tasmania pilot · {p.total} fictional cases</h2>
  <p>Separate from general workloads, forecasts and CSV exports. Only released decisions count towards active outcomes.</p>
  <p>{p.invited} invited ({p.expired} expired) · {p.active} active · {p.blocked} blocked · {p.closed} closed</p>
  {p.blocked>0&&<p role="alert" className={s.alert}>Check pilot access and role assignments before proceeding.</p>}
  <dl className={a.metrics}>
   <div><dt>Awaiting decision</dt><dd>{p.pending}</dd></div>
   <div><dt>Approved outright</dt><dd>{p.approved}</dd></div>
   <div><dt>With conditions</dt><dd>{p.conditional}</dd></div>
   <div><dt>Refused</dt><dd>{p.refused}</dd></div>
  </dl>
  <p>Of {p.approved+p.conditional} active approvals, {p.registered} registered and {p.awaiting} awaiting registration.</p>
  <a href="/authority-service/tasmania">Open Tasmania cases</a>
 </section>;
}
