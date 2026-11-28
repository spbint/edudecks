const fs=require('fs'),cp=require('child_process');
const html=fs.readFileSync('integration-audit/live-root.html','utf8');
const assets=[...html.matchAll(/\bsrc="([^"]+\.js(?:\?[^\"]*)?)"/g)].map(x=>x[1]);
let main=0,staging=0,other=0,failed=0;
for(const asset of [...new Set(assets)]){try{const url=new URL(asset,'https://www.mylearna.com').href;let body=cp.execFileSync('curl.exe',['-sS','--max-time','15',url],{encoding:'utf8',maxBuffer:25*1024*1024});if(body.includes('jgllsqixpfypunnstinl.supabase.co'))main++;if(body.includes('owvxggviughmpursepof.supabase.co'))staging++;if(/https:\/\/[a-z0-9-]+\.supabase\.co/i.test(body))other++;}catch{failed++}}
console.log(JSON.stringify({assets:assets.length,mainProjectMatches:main,stagingProjectMatches:staging,assetsWithSupabaseHost:other,failed}));
