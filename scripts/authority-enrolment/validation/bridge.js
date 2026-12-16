export const supabase={rpc:(name,args)=>window.fixtureRpc(name,args),auth:{onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})}};
