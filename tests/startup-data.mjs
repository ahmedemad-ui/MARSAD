// The 2026 form's columns, with MADE-UP startups, people, links and texts.
export const HEAD=['User IP|hidden-1','Submission ID|hidden-4','Submission Date|hidden-2','Submission Time|hidden-3','Startup Name|text-1','Website|url-6','Pitch your Startup in one sentence|text-2','Country|select-19','City|text-3','What problem/need are you trying to solve?|textarea-5','What is your solution?|textarea-6','Provide (a) link(s) for any documents or videos that can help us better understand your product/service|textarea-22','Stage of Development|select-17','If Yes, kindly explain:|text-4','Number of Team Members|number-1','Member 1: Full name in English|name-2','Member 1: Nationality|select-8','Member 1: Email Address|email-2','Member 1: Mobile Phone|phone-1','Member 1: Gender|select-2','Member 2: Full name in English|name-4','Member 2: Email Address|email-3','Member 2: Gender|select-3'];
const R=`25/08/2026|Alpha Clinic|Jordan|MVP|1|clinic for your financial health
26/08/2026|Bravo Green|Jordan|MVP|2|Towards a green and sustainable economy
31/08/2026|Charlie Gate (CG)|Jordan|MVP|5|helps banks assess green finance
04/09/2026|D.E.L.T.A.|Morocco|MVP|1|voice AI for visually impaired people banking
05/09/2026|test|Egypt|MVP|1|test
06/09/2026|Echo Pay|Lebanon|Seed|2|liquidity gap and wages
06/09/2026|Foxtrot|Palestine|Prototype|2|Regtech Fraud Detection
07/09/2026|Golf LLC|Qatar|Seed|1|Insurtech Platform
08/09/2026|HOTEL|Jordan|MVP|1|Tips for staff
08/09/2026|India Farm|Egypt|MVP|3|Farm waste
08/09/2026|JULIET|Jordan|MVP|4|commerce and financial infrastructure
08/09/2026|HOTEL|Jordan|MVP|1|Tips for staff. Second
10/09/2026|Kilo Eye|United Arab Emirates|Idea|1|Inspecting the skyline using drone
12/09/2026|Lima Horizon|Lebanon|Prototype|4|financial technology
12/09/2026|Mike|Tunisia|Seed|5|insurance agents
12/09/2026|November|Tunisia|Seed|5|Zakat calculation
14/09/2026|Oscar|Tunisia|Prototype|2|Probabilistic forecasting for business
14/09/2026|PAPA LLC|Qatar|Seed|2|FinTech platform
14/09/2026|Quebec Hire|Tunisia|MVP|1|AI interview platform for HR
14/09/2026|Romeo|Tunisia|Growth|2|Halal stock and ETF screening
16/09/2026|Sierra|United Arab Emirates|Growth|3|AI CFO Co-pilot
16/09/2026|TANGO|United Arab Emirates|Prototype|2|early-warning system financial institutions
17/09/2026|Uniform|United Arab Emirates|Growth|2|PAYMENTS
20/09/2026|Victor|Palestine|Seed|2|contract and payment`.split('\n').map(x=>x.split('|'));
export const ROWS=R.map((r,i)=>['1.1.1.1',String(100+i),r[0],'4:04:00 pm, EET',r[1],r[1]==='Kilo Eye'||r[1]==='TANGO'?'':'https://site'+i+'.com',r[5],r[2],'City',r[5],r[5],r[1]==='TANGO'?'https://drive.google.com/x':'',r[3]+'-Stage','',r[4],r[1]==='test'?'test':'Sample Person '+i,r[2],(r[1]==='HOTEL'?'hotel':'p'+i)+'@example.com','+2010000'+(1000+i),i%3?'Male':'Female',+r[4]>1?'Second Person':'',+r[4]>1?'q'+i+'@example.com':'',+r[4]>1?(i%2?'Female':'Male'):'']);
export const PARTNERS=[['08/09/2026','Whiskey'],['08/09/2026','Xray'],['19/09/2026','Yankee']];
export const PASSED=['HOTEL','Charlie Gate (CG)','Foxtrot','Oscar','Echo Pay','TANGO','Whiskey','Xray','Yankee'];
