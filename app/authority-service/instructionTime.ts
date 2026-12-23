// Temporary planning inputs only. A total never proves compliance with a daily minimum.
export const timeProfiles=["US-CO","US-ND","US-GA","US-NE","US-WI"];
export function timePlan(profile:string,days:number,minutes:number,shortest:number|null,band:string){
 if(!timeProfiles.includes(profile)||!Number.isInteger(days)||days<1||days>366||
    !Number.isInteger(minutes)||minutes<days||minutes>days*1440)return null;
 const daily=profile==="US-GA"?270:profile==="US-ND"?240:0;
 if(daily&&shortest!==null&&(!Number.isInteger(shortest)||shortest<1||shortest*days>minutes||
    minutes>shortest+(days-1)*1440))return null;
 const targetDays=profile==="US-CO"?172:profile==="US-ND"?175:profile==="US-GA"?180:0;
 const annual=profile==="US-WI"?875:profile==="US-NE"?(band==="elementary"?1032:band==="secondary"?1080:0):0;
 if(profile==="US-NE"&&!annual)return null;
 return {remainingDays:Math.max(0,targetDays-days),targetDays,
  average:minutes/days,averageShortfall:profile==="US-CO"?Math.max(0,240*days-minutes):null,
  daily,shortDay:daily&&shortest!==null?shortest<daily:null,
  annual,minutesLeft:annual?Math.max(0,annual*60-minutes):null};
}

// Each level is part of the preceding total. Additional time at the most
// specific level also counts toward both broader requirements.
export function missouriPlan(total:number,core:number,atHome:number){
 if(![total,core,atHome].every(n=>Number.isFinite(n)&&n>=0)||atHome>core||core>total)return null;
 const deficits=[Math.max(0,1000-total),Math.max(0,600-core),Math.max(0,400-atHome)];
 return {deficits,minimum:Math.max(...deficits)};
}

export function iowaPlan(quarters:number[]){
 if(quarters.length!==4||!quarters.every(n=>Number.isInteger(n)&&n>=0&&n<=366))return null;
 const total=quarters.reduce((a,b)=>a+b,0);
 if(total>366)return null;
 return {total,missing:quarters.map(n=>Math.max(0,37-n))};
}

export function indianaPlan(prior:number,home:number){
 if(![prior,home].every(n=>Number.isInteger(n)&&n>=0)||prior+home>366)return null;
 return Math.max(0,180-prior-home);
}
