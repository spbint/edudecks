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
