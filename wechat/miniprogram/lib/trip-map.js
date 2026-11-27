// Stored weather coordinates stay WGS84. Only map display uses GCJ02.
const valid=p=>p&&Number.isFinite(p.lat)&&Number.isFinite(p.lng)&&Math.abs(p.lat)<=90&&Math.abs(p.lng)<=180;
function gcj02(p){
 const {lat,lng}=p;if(lng<72.004||lng>137.8347||lat<0.8293||lat>55.8271)return {latitude:lat,longitude:lng};
 const pi=Math.PI,x=lng-105,y=lat-35;
 let a=-100+2*x+3*y+.2*y*y+.1*x*y+.2*Math.sqrt(Math.abs(x));
 a+=(20*Math.sin(6*x*pi)+20*Math.sin(2*x*pi))*2/3+(20*Math.sin(y*pi)+40*Math.sin(y/3*pi))*2/3+(160*Math.sin(y/12*pi)+320*Math.sin(y*pi/30))*2/3;
 let b=300+x+2*y+.1*x*x+.1*x*y+.1*Math.sqrt(Math.abs(x));
 b+=(20*Math.sin(6*x*pi)+20*Math.sin(2*x*pi))*2/3+(20*Math.sin(x*pi)+40*Math.sin(x/3*pi))*2/3+(150*Math.sin(x/12*pi)+300*Math.sin(x/30*pi))*2/3;
 const rad=lat/180*pi,magic=1-.00669342162296594323*Math.sin(rad)**2,sqrt=Math.sqrt(magic);
 return {latitude:lat+a/((6378245*(1-.00669342162296594323))/(magic*sqrt)*pi)*180,longitude:lng+b/(6378245/sqrt*Math.cos(rad)*pi)*180};
}
function mapPoint(p){
 if(Number.isFinite(p.mapLatitude)&&Number.isFinite(p.mapLongitude)&&Math.abs(p.mapLatitude-p.lat)<.03&&Math.abs(p.mapLongitude-p.lng)<.03)return {latitude:p.mapLatitude,longitude:p.mapLongitude};
 return gcj02(p);
}
function wgs84FromMap(latitude,longitude){
 let lat=latitude,lng=longitude;
 for(let i=0;i<6;i++){const projected=gcj02({lat,lng});lat+=latitude-projected.latitude;lng+=longitude-projected.longitude;}
 return {lat,lng};
}
function picked(latitude,longitude,name,type,source='map',accuracy=null){
 if(!Number.isFinite(latitude)||!Number.isFinite(longitude)||Math.abs(latitude)>90||Math.abs(longitude)>180)throw Error('地图返回位置无效');
 return {...wgs84FromMap(latitude,longitude),mapLatitude:latitude,mapLongitude:longitude,name:name||'自选钓位',type,locationSource:source,...(Number.isFinite(accuracy)&&accuracy>=0?{accuracy}:{})};
}
function groups(plans){
 const grouped=new Map();
 for(const p of [...plans].sort((a,b)=>(b.date||'').localeCompare(a.date||'')||(b.time||'').localeCompare(a.time||'')||a.id.localeCompare(b.id))){
  if(!valid(p.place))continue;
  const key=p.place.lat.toFixed(6)+','+p.place.lng.toFixed(6),existing=grouped.get(key);
  if(existing)existing.records.push(p);else grouped.set(key,{key,place:p.place,records:[p]});
 }
 return [...grouped.values()].map((g,index)=>{
  const photo=g.records.find(p=>p.photoCount>0||p.photos&&p.photos.length),first=g.records[0];
  return {...g,id:index+1,...mapPoint(g.place),name:first.name||g.place.name||'出钓地点',count:g.records.length,photoId:photo&&photo.id,photo:'',photoError:false};
 });
}
function page(plans,pageIndex=0,size=12){
 const all=groups(plans),pages=Math.ceil(all.length/size),index=Math.max(0,Math.min(pageIndex,Math.max(0,pages-1))),visible=all.slice(index*size,(index+1)*size);
 return {groups:visible,page:index,pages,total:all.length,located:all.reduce((n,g)=>n+g.count,0),missing:plans.filter(p=>!valid(p.place)).length,
 center:visible.length?{latitude:visible[0].latitude,longitude:visible[0].longitude}:null,
 points:visible.map(g=>({latitude:g.latitude,longitude:g.longitude}))};
}
function markers(groups){return groups.map(g=>({id:g.id,latitude:g.latitude,longitude:g.longitude,iconPath:'/assets/map-pin.png',width:18,height:25,anchor:{x:.5,y:1},customCallout:{display:'ALWAYS',anchorY:0},zIndex:g.id}));}
module.exports={valid,gcj02,mapPoint,wgs84FromMap,picked,groups,page,markers};
