// Compressed private image attachments; cloud reads always go through the account-owned record.
const schema=require('./record-schema');
const promise=(fn,args)=>new Promise((resolve,reject)=>fn({...args,success:resolve,fail:reject}));
async function choose(count){
 if(wx.requirePrivacyAuthorize)await promise(wx.requirePrivacyAuthorize,{});
 const selected=await promise(wx.chooseMedia,{count,mediaType:['image'],sourceType:['album','camera'],sizeType:['compressed']});
 const result=[],fs=wx.getFileSystemManager();
 for(const file of selected.tempFiles){
  let path=file.tempFilePath;
  for(const options of [{quality:65,compressedWidth:960},{quality:40,compressedWidth:640}]){
   const compressed=await promise(wx.compressImage,{src:path,...options});path=compressed.tempFilePath;
   const data=(await promise(fs.readFile.bind(fs),{filePath:path,encoding:'base64'})).data;
   const clean=schema.photos([{data}]);if(clean){result.push({...clean[0],path});break;}
  }
  if(result.length!==selected.tempFiles.indexOf(file)+1)throw Error('图片压缩后仍过大，请选择其他图片');
 }
 return result;
}
async function materialize(id,photos){
 if(!photos.length)return [];
 const fs=wx.getFileSystemManager(),safe=String(id).replace(/[^a-zA-Z0-9-]/g,'').slice(0,100),paths=[];
 for(let i=0;i<photos.length;i++){
  const photo=photos[i];if(photo.path&&!photo.data){paths.push(photo.path);continue;}
  const filePath=wx.env.USER_DATA_PATH+'/lurecast-catch-'+safe+'-'+i+'.'+photo.extension;
  await promise(fs.writeFile.bind(fs),{filePath,data:photo.data,encoding:'base64'});paths.push(filePath);
 }
 return paths;
}
function removeLocal(photos){const fs=wx.getFileSystemManager();for(const photo of photos||[]){const p=photo.path;if(typeof p==='string'&&p.startsWith(wx.env.USER_DATA_PATH+'/lurecast-catch-'))try{fs.unlinkSync(p);}catch(_){}}}
function removeCached(id){const safe=String(id).replace(/[^a-zA-Z0-9-]/g,'').slice(0,100);for(let i=0;i<3;i++)for(const extension of ['jpg','png'])removeLocal([{path:wx.env.USER_DATA_PATH+'/lurecast-catch-'+safe+'-'+i+'.'+extension}]);}
module.exports={choose,materialize,removeLocal,removeCached};
