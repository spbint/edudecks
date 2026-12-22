import Demo from "./planner-preview/Demo";
export default function PlannerTest(){
 const day=new Intl.DateTimeFormat("sv-SE",{timeZone:"Australia/Hobart"}).format(new Date());
 return <Demo day={day}/>;
}
