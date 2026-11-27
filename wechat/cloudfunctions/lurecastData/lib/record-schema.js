const profiles=require('./fish-profiles');
const text=(v,n)=>typeof v==='string'?v.trim().slice(0,n):'';
function point(value){
 if(!value||!text(value.name,60)||!Number.isFinite(value.lat)||Math.abs(value.lat)>90||!Number.isFinite(value.lng)||Math.abs(value.lng)>180||!['fresh','sea'].includes(value.type))return null;
 if(value.species!==undefined&&(!Array.isArray(value.species)||value.species.length>40||value.species.some(id=>!profiles.some(p=>p.id===id&&p.domestic&&p.habitat===value.type))))return null;
 if(value.water!==undefined&&(!Number.isInteger(value.water)||value.water<0||value.water>5))return null;
 if(value.customSpecies!==undefined&&(!Array.isArray(value.customSpecies)||value.customSpecies.length>20||value.customSpecies.some(v=>typeof v!=='string'||!v.trim()||v.length>40)))return null;
 const precise=Number.isFinite(value.mapLatitude)&&Number.isFinite(value.mapLongitude)&&Math.abs(value.mapLatitude)<=90&&Math.abs(value.mapLongitude)<=180&&Math.abs(value.mapLatitude-value.lat)<.03&&Math.abs(value.mapLongitude-value.lng)<.03;
 return {...(precise?{mapLatitude:value.mapLatitude,mapLongitude:value.mapLongitude}:{}),locationSource:['gps','map','search'].includes(value.locationSource)?value.locationSource:'unknown',...(Number.isFinite(value.accuracy)&&value.accuracy>=0?{accuracy:value.accuracy}:{}),customSpecies:[...new Set(value.customSpecies||[])],name:text(value.name,60),lat:value.lat,lng:value.lng,type:value.type,species:[...new Set(value.species||[])],water:value.water||0};
}
function review(value){
 if(!value)return null;
 const typed=text(value.targetName,40),fish=profiles.find(p=>p.domestic&&(typed?p.name===typed:p.id===value.targetId));
 if(value.targetId&&!typed&&!fish)return null;
 const minutes=value.minutes===undefined||value.minutes===null||value.minutes===''?null:value.minutes;
 const hooked=typeof value.hooked==='boolean'?value.hooked:Number.isInteger(value.caught)?value.caught>0:null;
 const caught=value.caught===undefined||value.caught===null||value.caught===''?null:value.caught;
 const contact=value.contact||'unknown';
 if(minutes!==null&&(!Number.isFinite(minutes)||minutes<=0||minutes>1440)||!['yes','no','unknown'].includes(contact)||caught!==null&&(!Number.isInteger(caught)||caught<0||caught>999)||hooked===true&&contact==='no'||hooked===false&&caught>0||hooked===true&&caught===0)return null;
 return {targetId:fish?fish.id:'',targetName:typed||(fish&&fish.name)||'',fishType:text(value.fishType,40),minutes,contact,hooked,caught,bait:text(value.bait,80),note:text(value.note,300)};
}
function validDate(value){return typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value+'T00:00:00Z'))&&new Date(value+'T00:00:00Z').toISOString().slice(0,10)===value;}
function photos(value){
 if(value===undefined)return [];
 if(!Array.isArray(value)||value.length>3)return null;
 const result=[];
 for(const photo of value){
  if(!photo||typeof photo.data!=='string'||photo.data.length>262144||photo.data.length<16||photo.data.length%4||!(/^[A-Za-z0-9+/]*={0,2}$/).test(photo.data))return null;
  const extension=photo.data.startsWith('/9j/')?'jpg':photo.data.startsWith('iVBORw0KGgo')?'png':null;
  if(!extension)return null;result.push({data:photo.data,extension});
 }
 return result;
}
function weather(value){
 if(!value||!['forecast','manual','unavailable'].includes(value.source))return null;
 return {source:value.source,summary:text(value.summary,200),observed:text(value.observed,200),date:text(value.date,10),time:text(value.time,5),retrievedAt:text(value.retrievedAt,40)};
}
function snapshot(value){
 if(!value||!text(value.fish,40)||!Number.isInteger(value.score)||value.score<0||value.score>85)return null;
 return {fish:text(value.fish,40),score:value.score,window:text(value.window,80),bait:text(value.bait,120),confirmed:value.confirmed===true,weatherAt:text(value.weatherAt,40),version:'weather-0.4',weatherSummary:text(value.weatherSummary,160)};
}
module.exports={point,review,snapshot,weather,validDate,photos};
