import {supabase} from '@/lib/supabaseClient';
import React from 'react';
import {createRoot} from 'react-dom/client';
import ReviewDesk from '@/app/authority-service/review/ReviewDesk';
createRoot(document.getElementById('root')).render(<ReviewDesk reviewAction={(name,args)=>supabase.rpc("authority_review_"+name,args)} userId={window.actor.uid} office={window.actor.officer}/>);
