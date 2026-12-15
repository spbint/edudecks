import React from 'react';
import {createRoot} from 'react-dom/client';
import ReviewDesk from '@/app/authority-service/review/ReviewDesk';
createRoot(document.getElementById('root')).render(<ReviewDesk userId={window.actor.uid} office={window.actor.officer}/>);
