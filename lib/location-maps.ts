import officeEmbeds from '../data/office-map-embeds.json' with {type:'json'};
export function validGoogleMapsUrl(value:string):boolean {
  if(value==='')return true;
  if(/(?:\/|%2f)(?:\.\.|%2e%2e)(?:\/|%2f|$)/i.test(value))return false;
  try {
    const url=new URL(value);
    if(url.protocol!=='https:'||url.username||url.password||url.port||/[\s\\\u0000-\u001f\u007f]/.test(value))return false;
    return (['www.google.com','google.com','maps.google.com','www.google.co.in','google.co.in'].includes(url.hostname)&&/^\/maps(?:\/|$)/.test(url.pathname)) ||
      (url.hostname==='maps.app.goo.gl'&&/^\/[a-zA-Z0-9_-]+$/.test(url.pathname)) ||
      (url.hostname==='goo.gl'&&/^\/maps\/[a-zA-Z0-9_-]+$/.test(url.pathname));
  }catch{return false;}
}

export function validGoogleEmbedUrl(value:string):boolean {
  if(!value)return true;
  if(!validGoogleMapsUrl(value))return false;
  const url=new URL(value);
  return url.hostname==='www.google.com'&&url.pathname==='/maps/embed'&&!!url.searchParams.get('pb');
}
type MapLocation={name:string;address:string;googleMapsUrl?:string;googlePlaceId?:string;googleMapsEmbedUrl?:string};
// Matched against Google Maps on 2026-11-09. Only enrich the original office
// addresses; new locations and explicitly saved map destinations are preserved.
export function withOfficeMap<T extends MapLocation>(location:T):T {
  if(location.googleMapsUrl||location.googlePlaceId||location.googleMapsEmbedUrl)return location;
  const address=location.address.toLowerCase();
  if(/42\s*n\b/.test(address)&&address.includes('bryant')&&/thoothukudi|tuticorin/.test(address))
    return {...location,googlePlaceId:'ChIJE2vh4LXvAzsRbR5bwk5Ijbc'};
  if(/11\s*\/\s*62/.test(address)&&address.includes('perumalpuram')&&address.includes('tirunelveli'))
    return {...location,googlePlaceId:'ChIJv3SQZZgTBDsRVFOi7axnXYg'};
  return location;
}
export function locationMaps(location:MapLocation) {
  location=withOfficeMap(location);
  const query=`Hill Charity, ${location.name}, ${location.address}`;
  const saved=location.googleMapsUrl&&validGoogleMapsUrl(location.googleMapsUrl)?location.googleMapsUrl:'';
  const savedUrl=saved?new URL(saved):undefined;
  const linkedPlaceId=savedUrl?.searchParams.get('query_place_id')||savedUrl?.searchParams.get('destination_place_id');
  const placeId=location.googlePlaceId?.trim()||(linkedPlaceId&&/^[a-zA-Z0-9_-]+$/.test(linkedPlaceId)?linkedPlaceId:'');
  const params=new URLSearchParams({api:'1',query});
  if(placeId)params.set('query_place_id',placeId);
  // Use the same Place ID for both the embedded map and the external link.
  const openUrl=placeId?`https://www.google.com/maps/search/?${params}`:saved||`https://www.google.com/maps/search/?${params}`;
  const cid=savedUrl?.searchParams.get('cid');
  const embedQuery=query;
  const embedParams=new URLSearchParams({q:embedQuery,z:'16',output:'embed'});
  if(!placeId&&cid&&/^\d+$/.test(cid)){embedParams.delete('q');embedParams.set('cid',cid);}
  const exactEmbed=placeId?(officeEmbeds as Record<string,string>)[placeId]:undefined;
  const customEmbed=location.googleMapsEmbedUrl&&validGoogleEmbedUrl(location.googleMapsEmbedUrl)?location.googleMapsEmbedUrl:'';
  const embedUrl=customEmbed||exactEmbed||`https://maps.google.com/maps?${embedParams}`;
  return {openUrl,embedUrl};
}
