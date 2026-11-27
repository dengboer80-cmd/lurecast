const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const M=require('../miniprogram/lib/trip-map');
const place={name:'杭州',lat:30.2741,lng:120.1551,type:'fresh'};
test('trip map displays only real locations, keeps original weather coordinates and groups same-point sessions with photo preference',()=>{
 const original=structuredClone(place),plans=[{id:'a',date:'2026-11-25',place,photoCount:1},{id:'b',date:'2026-11-27',place},{id:'c',place:null},{id:'d',place:{lat:NaN,lng:120}}];
 const view=M.page(plans);assert.equal(view.located,2);assert.equal(view.missing,2);assert.equal(view.groups.length,1);assert.equal(view.groups[0].photoId,'a');assert.equal(view.groups[0].count,2);assert.deepEqual(view.groups[0].records.map(p=>p.id),['b','a']);assert.deepEqual(place,original);
 assert.ok(Math.abs(view.center.latitude-place.lat)<.01&&Math.abs(view.center.latitude-place.lat)>.0001);assert.ok(Math.abs(view.center.longitude-place.lng)<.01&&Math.abs(view.center.longitude-place.lng)>.0001);
 assert.deepEqual(M.gcj02({lat:48.8566,lng:2.3522}),{latitude:48.8566,longitude:2.3522});
 assert.equal(M.markers(view.groups)[0].id,view.groups[0].id);
});
test('trip map pagination exposes every location without invented offsets',()=>{
 const plans=Array.from({length:25},(_,i)=>({id:String(i),date:'2026-11-27',place:{...place,lat:30+i*.01}}));
 const pages=[0,1,2].map(n=>M.page(plans,n));assert.equal(pages[0].groups.length,12);assert.equal(pages[2].groups.length,1);assert.equal(new Set(pages.flatMap(p=>p.groups.map(g=>g.key))).size,25);assert.equal(M.page(plans,100).page,2);assert.equal(M.page([]).center,null);
});
function setup(){const base=path.resolve(__dirname,'../miniprogram');for(const key of Object.keys(require.cache))if(key.startsWith(base))delete require.cache[key];let spec;global.wx={getStorageSync(){return '';},showToast(){}};global.Page=p=>spec=p;const S=require('../miniprogram/lib/state'),A=require('../miniprogram/lib/account'),P=require('../miniprogram/lib/catch-photos');require('../miniprogram/pages/plans/index');const p={...spec,data:structuredClone(spec.data),setData(v){Object.assign(this.data,v);}};return {p,S,A,P};}
test('private map images load with bounded concurrency; cancelled hydration cannot show stale account images',async()=>{
 const {p,A,P}=setup();p.data.signedIn=true;let active=0,peak=0;
 A.request=async(kind,operation,{id})=>{assert.equal(kind,'plans');assert.equal(operation,'photos');active++;peak=Math.max(peak,active);await Promise.resolve();active--;return {photos:[{data:id,extension:'jpg'}]};};
 P.materialize=async(id)=>['/private/'+id+'.jpg'];
 const records=Array.from({length:5},(_,i)=>({id:'r'+i,date:'2026-11-27',place:{...place,lat:30+i*.01},photoCount:1}));const groups=M.groups(records);p._mapRun=1;await p.hydrateMap(groups,1);assert.ok(peak<=2);assert.ok(p.data.mapGroups.every(g=>g.photo));
 let resolve;A.request=()=>new Promise(r=>resolve=r);p._mapPhotoCache=new Map();const pending=p.mapPhoto({id:'different-account-same-id',photoCount:1});p._mapPhotoCache=new Map();resolve({photos:[{data:'a',extension:'jpg'}]});await pending;assert.equal(p._mapPhotoCache.size,0);
 const before=p.data.mapGroups;p._mapRun=5;await p.hydrateMap(groups,4);assert.equal(p.data.mapGroups,before);
});
test('map marker opens the matching record and a locator update retains record identity',async()=>{
 const {p,S}=setup();const records=[{id:'trip-first',date:'2026-11-27',place,review:{}},{id:'trip-second',date:'2026-11-26',place,review:{}}];
 p.setPlans(records);await p.mapMarkerTap({detail:{markerId:1}});assert.equal(p.data.mapSelected.id,'trip-first');assert.equal(p.data.mapGroupRecords.length,2);await p.mapRecordTap({currentTarget:{dataset:{id:'trip-second'}}});assert.equal(p.data.mapSelected.id,'trip-second');
 let written;S.plans=()=>records;S.write=(key,value)=>{written=value;return true;};await p.saveLocation('trip-second',{name:'尤溪',lat:26.17,lng:118.19,type:'fresh'});assert.equal(written[1].id,'trip-second');assert.equal(written[1].place.lat,26.17);assert.equal(written[0].place.lat,place.lat);
});

test('native map picks retain exact GCJ02 for display while roundtripping weather coordinates without double conversion',()=>{
 const raw={latitude:30.2717787268833,longitude:120.159795257014},p=M.picked(raw.latitude,raw.longitude,'实际钓位','fresh');
 const projected=M.gcj02(p);assert.ok(Math.abs(projected.latitude-raw.latitude)<1e-7);assert.ok(Math.abs(projected.longitude-raw.longitude)<1e-7);
 assert.deepEqual(M.mapPoint(p),raw);assert.deepEqual(M.groups([{id:'one',date:'2026-11-27',place:p}]).map(g=>[g.latitude,g.longitude]),[[raw.latitude,raw.longitude]]);
 const cleaned=require('../miniprogram/lib/record-schema').point({...p,accuracy:18});assert.equal(cleaned.mapLatitude,raw.latitude);assert.equal(cleaned.locationSource,'map');assert.equal(cleaned.accuracy,18);
 const stale={...p,mapLatitude:50,mapLongitude:80};assert.notEqual(M.mapPoint(stale).latitude,50);
 assert.deepEqual(M.wgs84FromMap(48.8566,2.3522),{lat:48.8566,lng:2.3522});
});
