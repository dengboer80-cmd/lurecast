const S=require('../../lib/state'),A=require('../../lib/account'),F=require('../../lib/free-data'),schema=require('../../lib/record-schema'),profiles=require('../../lib/fish-profiles');
const contacts=['请选择','有口','无口','不确定'],hooks=['请选择','有中鱼','未中鱼'];
const id=()=> 'trip-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,12);
function weatherSummary(h){
 const v=[];if(Number.isFinite(h.temperature))v.push('气温 '+h.temperature+'°C');if(Number.isFinite(h.windSpeed))v.push('风速 '+h.windSpeed+'km/h');if(Number.isFinite(h.pressure))v.push('气压 '+h.pressure+'hPa');
 const code=h.weatherCode;v.push(code>=95?'雷暴':code>=80?'阵性降水':code>=71?'雪':code>=51?'降水':code>=45?'雾':code===3?'阴':code===1||code===2?'多云':code===0?'晴':'天气现象缺失');return v.join(' · ');
}
Page({
 data:{mode:0,modes:['出钓记录','未来出钓计划'],photoViews:[],photoBusy:false,name:'',place:null,date:'',today:'',time:'',targetName:'',fishType:'',targetIndex:0,fishNames:['请选择或直接自填'],hours:'',contactIndex:0,hookIndex:0,contacts,hooks,bait:'',note:'',observed:'',weather:null,weatherStatus:'',weatherLoading:false,busy:false,signedIn:false},
 onLoad(){
  this._entryId=id();this._request=0;this._photos=[];delete S.state.pickedPlace;
  const time='',place=null;
  this.setData({name:'',place,date:S.dateKeys()[0],today:S.dateKeys()[0],time,signedIn:A.signedIn()});this.choices();
 },
 onShow(){
  let changed=false;
  if(S.state.pickedPlace){changed=true;const place=S.state.pickedPlace;delete S.state.pickedPlace;this.setData({place,targetIndex:0});this.choices();}
  if(!this._shown||changed){this._shown=true;return this.fetchWeather();}
 },
 onUnload(){this._request++;},
 choices(){this._fish=profiles.filter(p=>p.domestic&&(!this.data.place||p.habitat===this.data.place.type));this.setData({fishNames:['请选择或直接自填',...this._fish.map(p=>p.name)]});},
 locations(){S.state.locationDraft=this.data.place||S.state.place;wx.navigateTo({url:'/pages/locations/index?pick=1'});},
 points(){wx.navigateTo({url:'/pages/points/index?pick=1'});},
 input(e){const field=e.currentTarget.dataset.field;if(['name','targetName','fishType','hours','bait','note','observed'].includes(field))this.setData({[field]:e.detail.value});},
 target(e){this.setData({targetIndex:Number(e.detail.value),targetName:''});},
 contact(e){this.setData({contactIndex:Number(e.detail.value)});},
 hooked(e){this.setData({hookIndex:Number(e.detail.value)});},
 mode(e){this.setData({mode:this.data.date>this.data.today?1:Number(e.detail.value)});},
 date(e){this.setData({date:e.detail.value,mode:e.detail.value>this.data.today?1:0});return this.fetchWeather();},
 time(e){this.setData({time:e.detail.value});return this.fetchWeather();},
 skipWeather(){this._request++;this.setData({weather:null,weatherLoading:false,weatherStatus:'已跳过自动获取，可填写当时现场天气。'});},
 async fetchWeather(){
  const request=++this._request,{date,time,place}=this.data;this.setData({weather:null,weatherLoading:false});
  if(!place||!time){this.setData({weatherStatus:'天气选填，选择地点和时间后可获取。'});return;}
  if(date<S.dateKeys()[0]){this.setData({weatherStatus:'历史日期暂未接入天气回溯，请填写当时天气；不会用今天的天气替代。'});return;}
  if(!S.dateKeys().includes(date)){this.setData({weatherStatus:'该日期超出15天预报范围，可先保存计划。'});return;}
  this.setData({weatherLoading:true,weatherStatus:'正在获取所选地点与时段的天气预报…'});
  try{
   const result=await S.call('forecast',{lat:place.lat,lng:place.lng,habitat:place.type});if(request!==this._request)return;
   const data=F.normalizeWeather(result.weather,result.retrievedAt),h=data.hours.find(h=>h.time.startsWith(date+'T'+time.slice(0,2)+':'));
   if(!h)throw Error('所选时段缺少天气数据');
   this.setData({weather:{source:'forecast',summary:weatherSummary(h),date,time,retrievedAt:result.retrievedAt},weatherStatus:'已获取所选时段预报，保存后不会自动刷新。'});
  }catch(e){if(request===this._request)this.setData({weatherStatus:S.serviceError(e).message+'；可直接补充现场天气。'});}
  finally{if(request===this._request)this.setData({weatherLoading:false});}
 },
 async addPhotos(){
  if(this.data.photoBusy||this.data.busy)return;if(this._photos.length>=3)return wx.showToast({title:'每次最多3张鱼获图片',icon:'none'});
  this.setData({photoBusy:true});try{const photos=await require('../../lib/catch-photos').choose(3-this._photos.length);this._photos.push(...photos);this.setData({photoViews:this._photos.map(p=>p.path)});}catch(e){if(!/cancel/.test(e.errMsg||''))A.error(e);}finally{this.setData({photoBusy:false});}
 },
 removePhoto(e){if(this.data.busy||this.data.photoBusy)return;this._photos.splice(Number(e.currentTarget.dataset.index),1);this.setData({photoViews:this._photos.map(p=>p.path)});},
 previewPhoto(e){wx.previewImage({current:this.data.photoViews[Number(e.currentTarget.dataset.index)],urls:this.data.photoViews});},
 async save(){
  if(this.data.busy||this.data.photoBusy)return;
  const d=this.data;
  const place=d.place?schema.point({...d.place,name:d.name.trim()||d.place.name}):null,fish=this._fish[d.targetIndex-1];
  const review=schema.review({targetId:fish&&fish.id,targetName:d.targetName,fishType:d.fishType,minutes:String(d.hours).trim()?Math.round(Number(d.hours)*60*100)/100:null,contact:['','yes','no','unknown'][d.contactIndex],hooked:d.hookIndex?d.hookIndex===1:null,caught:d.hookIndex===2?0:null,bait:d.bait,note:d.note});
  const known=review&&profiles.find(f=>f.id===review.targetId);
  if(known&&place&&known.habitat!==place.type)return wx.showToast({title:'目标鱼与所选淡水／海水不匹配',icon:'none'});
  if(!schema.validDate(d.date))return wx.showToast({title:'请选择有效日期',icon:'none'});
  if(!review||d.place&&!place)return wx.showToast({title:'请检查已填内容：时长0–24小时，中鱼与无口不能同时选择',icon:'none'});
  if(A.signedIn()!==d.signedIn)return wx.showToast({title:'登录状态变化，请返回后重新进入',icon:'none'});
  const weather=schema.weather({...d.weather,source:d.weather?'forecast':d.observed.trim()?'manual':'unavailable',date:d.date,time:d.time,observed:d.observed});
  const entryType=d.mode===1||d.date>d.today?'plan':'log';
  const record={entryId:this._entryId,place,name:d.name.trim().slice(0,60),date:d.date,time:d.time,entryType,review,weather,photos:this._photos.map(({data,extension})=>({data,extension}))};
  this._request++;this.setData({weatherLoading:false});
  this.setData({busy:true});
  try{
   if(d.signedIn)await A.request('plans','add',{record});
   else{
    const paths=await require('../../lib/catch-photos').materialize(this._entryId,this._photos),local={...record,photos:paths.map(path=>({path})),photoCount:paths.length};
    const items=S.plans();if(!items.some(p=>p.id===this._entryId)&&!S.write('wx-lc-plans',[...items,{...local,id:this._entryId,note:'',review:{...review,...(entryType==='log'?{completedAt:new Date().toISOString()}:{})}}]))return;
   }
   wx.showToast({title:entryType==='plan'?'出钓计划已保存':'出钓记录已保存'});wx.navigateBack();
  }catch(e){A.error(e);}finally{this.setData({busy:false});}
 }
});
