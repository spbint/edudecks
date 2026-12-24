import {it,expect,vi} from 'vitest'
import {renderToStaticMarkup} from 'react-dom/server'
import Intake from './Intake'
vi.mock('../review/demo/demo.module.css',()=>({default:{panel:'panel',primary:'primary'}}))
for(const [role,stage,action,label] of [
 ['registrar','prepared','start','Start rehearsal'],
 ['officer','pending','accept','Accept my assignment'],
 ['council','pending','accept','Accept my assignment'],
 ['family','pending','','private invitation link'],
 ['registrar','ready','open','Create family invitation'],
 ['registrar','invited','replace','Replace invitation'],
 ['registrar','blocked','stop','End rehearsal'],
 ['registrar','stopped','','history has been preserved']
])it(role+' '+stage,()=>{
 const call=vi.fn()
 const html=renderToStaticMarkup(<Intake initial={{role,stage,actions:action?[action]:[],authority:'Synthetic',revision:0,roster:null,count:null,latest:null,expires:null}} call={call}/>)
 expect(html).toContain(label)
 expect(html).not.toContain('#invite=')
 expect(call).not.toHaveBeenCalled()
 if(role!=='registrar')expect(html).not.toMatch(/Start rehearsal|Create family invitation|End rehearsal/)
})
