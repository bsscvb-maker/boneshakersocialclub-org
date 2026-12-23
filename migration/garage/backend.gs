// Private Apps Script module. No public doGet/doPost. Call only from the
// existing token-verifying member gateway with server-derived identity/roster.
// Set BSSC_GARAGE_BOOK to a dedicated private spreadsheet after ACL verification.
// Create sheet Garage, header: id, record, photo1, photo2, photo3, photo4.
function garageOperation_(operation, data, context) {
  if (!context || !context.uid || !context.activeMembers ||
      !Object.prototype.hasOwnProperty.call(context.activeMembers, context.uid)) throw Error('Unavailable');
  const props=PropertiesService.getScriptProperties();
  if(props.getProperty('BSSC_GARAGE_ENABLED')!=='true')throw Error('Unavailable');
  const id=props.getProperty('BSSC_GARAGE_BOOK');
  if(!id)throw Error('Unavailable');
  // The existing read-only roster scope stays intact. The one additional
  // drive.file scope permits writing the dedicated app-created file only.
  const cfg=props.getProperties();
  if(id===cfg.ROSTER_ID||id===cfg.GRANT_SHEET_ID)throw Error('Unavailable');
  const lock=LockService.getScriptLock();lock.waitLock(10000);
  try {
    return garageDispatch_(operation,data,context,{
      rows:()=>{const v=Sheets.Spreadsheets.Values.get(id,'Garage!A2:B1001').values||[];return v.flatMap((r,i)=>{if(!r.length)return [];if(r.length!==2||!r[0]||!r[1])throw Error('Unavailable');const bike=JSON.parse(r[1]);if(bike.id!==r[0])throw Error('Unavailable');return [{row:i+2,id:r[0],bike}];});},
      photo:r=>(Sheets.Spreadsheets.Values.get(id,'Garage!C'+r+':F'+r).values||[[]])[0].join(''),
      write:(row,bike,photo)=>{const chunks=photo.match(/.{1,40000}/g)||[];while(chunks.length<4)chunks.push('');if(!row){const v=Sheets.Spreadsheets.Values.get(id,'Garage!A2:A1001').values||[];let i=v.findIndex(r=>!r.length);if(i<0)i=v.length;row=i+2;}if(row>1001)throw Error('Garage capacity reached');Sheets.Spreadsheets.Values.update({values:[[bike.id,JSON.stringify(bike),...chunks]]},id,'Garage!A'+row+':F'+row,{valueInputOption:'RAW'});},
      remove:r=>Sheets.Spreadsheets.Values.clear({},id,'Garage!A'+r+':F'+r),uuid:()=>Utilities.getUuid(),
      decode:vin=>{const cache=CacheService.getScriptCache(),key='garage-decode-'+context.uid;if(cache.get(key))throw Error('Wait a few seconds before trying again');cache.put(key,'1',5);
        const response=UrlFetchApp.fetch('https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues/'+encodeURIComponent(vin)+'?format=json',{muteHttpExceptions:true});
        if(response.getResponseCode()!==200)throw Error('VIN lookup unavailable');return JSON.parse(response.getContentText()).Results[0];},
      catalog:(year,make)=>{const cache=CacheService.getScriptCache(),key='garage-catalog-'+year+'-'+make.toLowerCase();const hit=cache.get(key);if(hit)return JSON.parse(hit);
        if(make&&year<=1995)return [];
        const url=make?'GetModelsForMakeYear/make/'+encodeURIComponent(make)+'/modelyear/'+year+'/vehicletype/motorcycle':'GetMakesForVehicleType/motorcycle';
        const response=UrlFetchApp.fetch('https://vpic.nhtsa.dot.gov/api/vehicles/'+url+'?format=json',{muteHttpExceptions:true});if(response.getResponseCode()!==200)throw Error('Catalog unavailable');
        const list=[...new Set(JSON.parse(response.getContentText()).Results.map(r=>make?r.Model_Name:r.MakeName).filter(Boolean))].sort();cache.put(key,JSON.stringify(list),21600);return list;}
    });
  } finally {lock.releaseLock();}
}
function garageDispatch_(op,data,ctx,store) {
  data=data||{};
  const own=(obj,key)=>Object.prototype.hasOwnProperty.call(obj,key);
  if(!ctx||!ctx.uid||!ctx.activeMembers||!own(ctx.activeMembers,ctx.uid))throw Error('Unavailable');
  const s=(v,n)=>typeof v==='string'?v.trim().slice(0,n):'';
  const year=v=>{const n=Number(v);return Number.isInteger(n)&&n>=1885&&n<=new Date().getFullYear()+2?n:null;};
  const ownerNames=Object.create(null);
  const ownerName=b=>{if(b.owner===ctx.uid)return s(ctx.activeMembers[ctx.uid],100);if(own(ownerNames,b.owner))return ownerNames[b.owner];return ownerNames[b.owner]=s(ctx.resolveOwner?ctx.resolveOwner(b):ctx.activeMembers[b.owner],100);};
  const publicBike=b=>({id:b.id,year:b.year,make:b.make,model:b.model,code:b.code,style:b.style,engine:b.engine,cylinders:b.cylinders,color:b.color,nickname:b.nickname,primary:b.primary,hasPhoto:b.hasPhoto,owner:ownerName(b)});
  const mine=b=>({...publicBike(b),mileage:b.mileage,mods:b.mods,shared:b.shared});
  if(op==='garageDecode') {
    const vin=s(data.vin,30).toUpperCase();if(!/^[A-HJ-NPR-Z0-9]{17}$/.test(vin))throw Error('Invalid VIN');
    const r=store.decode(vin);if(!r||!/^motorcycle$/i.test(r.VehicleType||'')||!r.Make||!r.Model||!year(r.ModelYear)||String(r.ErrorCode||'').split(',').map(x=>x.trim()).some(x=>['1','2','3','4','5','6','7','8','9','10','11','12','13','14'].includes(x)))throw Error('Motorcycle could not be verified; enter details manually.');
    return {bike:{year:year(r.ModelYear),make:s(r.Make,100),model:s(r.Model,120),code:s(r.Trim,80),style:s(r.BodyClass,100),engine:r.DisplacementCC?Math.round(Number(r.DisplacementCC))+' cc':'',cylinders:s(r.EngineCylinders,12)}};
  }
  if(op==='garageCatalog') {const make=s(data.make,100),y=year(data.year);if(make&&!y)throw Error('Choose a year');return {options:store.catalog(y||0,make)};}
  const rows=store.rows(),mineRows=rows.filter(x=>x.bike.owner===ctx.uid);
  const visible=x=>x.bike.owner===ctx.uid||(x.bike.shared===true&&!!ownerName(x.bike));
  if(op==='garageMine')return {bikes:mineRows.map(x=>mine(x.bike))};
  if(op==='garageClub')return {bikes:rows.filter(x=>x.bike.shared===true&&!!ownerName(x.bike)).map(x=>publicBike(x.bike))};
  const existing=rows.find(x=>x.id===data.id);
  if(op==='garagePhoto'){if(!existing||!visible(existing)||!existing.bike.hasPhoto)throw Error('Unavailable');return {photo:store.photo(existing.row)};}
  if(op==='garageDelete'){if(!existing||existing.bike.owner!==ctx.uid)throw Error('Unavailable');store.remove(existing.row);return {deleted:true};}
  if(op!=='garageSave')throw Error('Unavailable');
  if(data.id&&(!existing||existing.bike.owner!==ctx.uid))throw Error('Unavailable');
  if(!existing&&mineRows.length>=20)throw Error('Garage limit reached');
  if(!existing&&rows.length>=1000)throw Error('Garage capacity reached');
  const b=data.bike||{},record={id:existing?existing.id:store.uuid(),owner:ctx.uid,ownerIdentity:ctx.ownerIdentity||null,year:year(b.year),make:s(b.make,100),model:s(b.model,120),code:s(b.code,80),style:s(b.style,100),engine:s(b.engine,80),cylinders:s(b.cylinders,12),color:s(b.color,80),nickname:s(b.nickname,80),mileage:s(b.mileage,20),mods:s(b.mods,600),primary:b.primary===true,shared:b.shared===true};
  if(!record.year||!record.make||!record.model||record.mileage&&!/^\d{1,8}$/.test(record.mileage))throw Error('Invalid motorcycle details');
  let photo=existing&&existing.bike.hasPhoto?store.photo(existing.row):'';
  if(data.photo!==undefined) {
    if(typeof data.photo!=='string'||data.photo.length>150000||(data.photo&&!/^\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(data.photo)))throw Error('Invalid JPEG');
    photo=data.photo;
  }
  record.hasPhoto=!!photo;store.write(existing?.row||null,record,photo);return {bike:mine(record)};
}
