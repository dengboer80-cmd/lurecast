const S=require('../../lib/state'),Places=require('../../lib/nation-data'),M=require('../../lib/trip-map');
Page({
 data:{query:'',provinceIndex:0,provinces:['全国',...Places.provinces],habitatIndex:0,habitats:['淡水河湖','海水 / 沿海'],results:[],status:'',mapLat:30.27,mapLng:120.15,mapScale:13,mapMarkers:[],mapPicked:false,mapName:'',mapSource:'map',accuracy:null,mapHint:'放大地图后，点击实际钓位；也可移动地图后使用中心点。',mapError:''},_request:0,
 onLoad(options={}){
  this._returnPick=options.pick==='1';const list=S.read('wx-lc-recent',[]),initial=S.state.locationDraft||S.state.place;delete S.state.locationDraft;
  const center=M.mapPoint(initial);
  this.setData({mapLat:center.latitude,mapLng:center.longitude,mapScale:initial.locationSource==='search'?12:15,results:Array.isArray(list)?list.filter(S.valid).map(p=>({...p,id:p.lat+','+p.lng,caption:p.locationSource==='map'?'地图选点':p.locationSource==='gps'?'手机定位':'天气地点（建议精确选点）'})):[],habitatIndex:initial.type==='sea'?1:0,status:'城市、区县搜索是参考位置，不能直接当作精确钓位。'});
 },
 onUnload(){this._request++;},
 input(e){this.setData({[e.currentTarget.dataset.field]:e.detail.value});},
 province(e){this.setData({provinceIndex:Number(e.detail.value)});},
 habitat(e){this.setData({habitatIndex:Number(e.detail.value)});},
 async search(){
  const q=this.data.query.trim(),id=++this._request;if(q.length<2)return wx.showToast({title:'至少输入两个字',icon:'none'});
  this.setData({results:[],status:'正在搜索全国地点…'});
  try{const r=await S.call('search',{query:q,province:this.data.provinceIndex?this.data.provinces[this.data.provinceIndex]:''});if(id!==this._request)return;
   this.setData({results:r.results.map(p=>({...p,locationSource:'search',id:p.lat+','+p.lng,caption:[p.admin,p.district,'粗略天气位置'].filter(Boolean).join(' · ')})),status:r.results.length?'点击结果后在地图确认实际钓位'+(r.partial?'（部分搜索服务未响应）':''):'未找到，可缩短地名、取消省份筛选或使用手机定位'});
  }catch(e){if(id===this._request)this.setData({status:e.message});}
 },
 choose(e){
  const p=this.data.results[Number(e.currentTarget.dataset.index)];if(!p)return;
  if(!this._returnPick)return this.use({...p,type:this.data.habitatIndex?'sea':'fresh'});
  const center=M.mapPoint(p);this.setData({mapLat:center.latitude,mapLng:center.longitude,mapScale:p.locationSource==='map'||p.locationSource==='gps'?17:12,mapName:p.name,mapPicked:false,mapMarkers:[],mapHint:'已移动到'+p.name+'附近。请继续放大并点选实际钓位，城市中心不代表钓点。'});wx.pageScrollTo({selector:'#precise-picker',duration:200});
 },
 use(p){try{if(this._returnPick)S.state.pickedPlace={...p};else S.choose(p);this._request++;wx.navigateBack({fail(){wx.switchTab({url:'/pages/home/index'});}});}catch(e){wx.showToast({title:e.message,icon:'none'});}},
 setMapPoint(latitude,longitude,source='map',accuracy=null){
  if(!Number.isFinite(latitude)||!Number.isFinite(longitude))return;
  this.setData({mapLat:latitude,mapLng:longitude,mapPicked:true,mapSource:source,accuracy,mapError:'',mapMarkers:[{id:1,latitude,longitude,iconPath:'/assets/map-pin.png',width:24,height:32,anchor:{x:.5,y:1}}],mapHint:source==='gps'?(Number.isFinite(accuracy)?'手机报告误差约'+Math.round(accuracy)+'米，可在地图上点选校准。':'手机未返回精度信息，请在地图上核对标点。'):'已选中地图位置，请核对后确认。'});
 },
 mapTap(e){this.setMapPoint(e.detail.latitude,e.detail.longitude);},
 useCenter(){if(!wx.createMapContext)return;wx.createMapContext('precise-location-map',this).getCenterLocation({success:r=>this.setMapPoint(r.latitude,r.longitude),fail:()=>this.setData({mapError:'无法读取地图中心，请直接点击地图选点。'})});},
 confirmMap(){if(!this.data.mapPicked)return;const d=this.data;try{this.use(M.picked(d.mapLat,d.mapLng,d.mapName.trim()||'自选钓位',d.habitatIndex?'sea':'fresh',d.mapSource,d.accuracy));}catch(e){wx.showToast({title:e.message,icon:'none'});}},
 mapFailed(){this.setData({mapError:'地图加载失败，请检查网络。定位不准时请勿直接确认。'});},
 locate(){
  const start=()=>{const id=++this._request;this.setData({status:'正在获取高精度手机位置…',mapPicked:false,mapMarkers:[],mapHint:'正在定位，请等待结果后再确认钓位。'});
   wx.getLocation({type:'gcj02',isHighAccuracy:true,highAccuracyExpireTime:8000,success:p=>{if(id!==this._request)return;this.setMapPoint(p.latitude,p.longitude,'gps',Number.isFinite(p.accuracy)?p.accuracy:null);this.setData({mapScale:18,status:'请在地图核对位置后点击确认。'});wx.pageScrollTo({selector:'#precise-picker',duration:200});},fail:()=>{if(id===this._request)this.setData({status:'手机定位未获授权或暂不可用。可移动地图并点选钓位；模拟器位置也可能与手机不同。'});}});
  };
  wx.showModal({title:'使用手机定位',content:'仅在本次点击获取位置，用于在地图上确认钓位和查询附近天气。可手动移动地图选点。',confirmText:'继续定位',success:r=>{if(!r.confirm)return;if(wx.requirePrivacyAuthorize)wx.requirePrivacyAuthorize({success:start,fail:()=>this.setData({status:'未同意定位隐私授权，可手动地图选点'})});else start();}});
 }
});
