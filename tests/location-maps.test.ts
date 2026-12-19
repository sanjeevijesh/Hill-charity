import {test} from 'node:test';
import assert from 'node:assert/strict';
import {locationMaps,validGoogleMapsUrl,validGoogleEmbedUrl,withOfficeMap} from '../lib/location-maps.ts';
import {locationSchema} from '../lib/model.ts';
const office={id:'office',name:'Example office',description:'',address:'12 Example Street, Chennai'};
test('original offices resolve to the matched listings without changing written addresses',()=>{
 const head={...office,address:'42N, Bryant Nagar 1st Street (East), Thoothukudi 628008'};
 assert.equal(new URL(locationMaps(head).openUrl).searchParams.get('query_place_id'),'ChIJE2vh4LXvAzsRbR5bwk5Ijbc');
 assert.match(locationMaps(head).embedUrl,/0xb78d484ec25b1e6d/);
 const regional={...office,address:'11/62, Perumalpuram 5th Street, Tirunelveli 628008'};
 assert.equal(new URL(locationMaps(regional).openUrl).searchParams.get('query_place_id'),'ChIJv3SQZZgTBDsRVFOi7axnXYg');
 assert.equal(withOfficeMap(regional).address,regional.address);
 const custom={...head,googleMapsUrl:'https://maps.app.goo.gl/custom'};
 assert.equal(withOfficeMap(custom),custom);
});
test('Place ID locks the external destination; unknown IDs retain a named embed fallback',()=>{
 const result=locationMaps({...office,googlePlaceId:'ChIJ_example-123',googleMapsUrl:'https://maps.app.goo.gl/example'});
 assert.equal(new URL(result.openUrl).searchParams.get('query_place_id'),'ChIJ_example-123');
 assert.equal(new URL(result.embedUrl).searchParams.get('q'),`Hill Charity, ${office.name}, ${office.address}`);
});
test('direct Google share links remain direct and place identifiers can be extracted',()=>{
 const saved='https://maps.app.goo.gl/example123';assert.equal(locationMaps({...office,googleMapsUrl:saved}).openUrl,saved);
 const place='https://www.google.com/maps/search/?api=1&query=Hill&query_place_id=ChIJ_example';
 assert.match(locationMaps({...office,googleMapsUrl:place}).embedUrl,/output=embed/);
 const cid='https://www.google.com/maps?cid=123456789';
 assert.equal(new URL(locationMaps({...office,googleMapsUrl:cid}).embedUrl).searchParams.get('cid'),'123456789');
});
test('unconfigured locations keep a named address fallback without fabricated coordinates',()=>{
 const result=locationMaps(office);assert.equal(new URL(result.openUrl).searchParams.get('query'),`Hill Charity, ${office.name}, ${office.address}`);
 assert.equal(new URL(result.openUrl).searchParams.get('query_place_id'),null);
 assert.equal(locationSchema.safeParse(office).success,true);
});
test('only secure Google Maps destinations survive validation and content parsing',()=>{
 for(const value of ['javascript:alert(1)','https://google.com.evil.test/maps/place/X','https://evil.test','https://user:pass@www.google.com/maps','https://www.google.com/url?q=https://evil.test','https://www.google.com:444/maps','http://maps.google.com/maps','https://maps.app.goo.gl/a/../../evil']){
  assert.equal(validGoogleMapsUrl(value),false,value);assert.equal(locationSchema.safeParse({...office,googleMapsUrl:value}).success,false,value);
 }
 for(const value of ['https://maps.app.goo.gl/abc123','https://goo.gl/maps/abc123','https://www.google.com/maps/place/Hill+Charity','https://maps.google.com/maps?cid=123'])assert.equal(validGoogleMapsUrl(value),true,value);
 assert.equal(locationSchema.safeParse({...office,googlePlaceId:'bad&query=other'}).success,false);
 const saved=locationSchema.parse({...office,googleMapsUrl:'https://maps.app.goo.gl/abc',googlePlaceId:'ChIJ_example'});
 assert.equal(saved.googlePlaceId,'ChIJ_example');
 assert.equal(saved.googleMapsUrl,'https://maps.app.goo.gl/abc');
});
test('embed fields accept only Google Maps iframe source URLs',()=>{
 for(const url of ['https://evil.test/maps/embed?pb=test','https://www.google.com/maps?pb=test','https://www.google.com/maps/embed','javascript:alert(1)']){
  assert.equal(validGoogleEmbedUrl(url),false);
  assert.equal(locationSchema.safeParse({...office,googleMapsEmbedUrl:url}).success,false);
 }
 const googleMapsEmbedUrl='https://www.google.com/maps/embed?pb=!1m18!test';
 assert.equal(locationSchema.parse({...office,googleMapsEmbedUrl}).googleMapsEmbedUrl,googleMapsEmbedUrl);
 assert.equal(locationMaps({...office,googleMapsEmbedUrl}).embedUrl,googleMapsEmbedUrl);
});
