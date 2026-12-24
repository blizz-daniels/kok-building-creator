// Common exterior schedule. The index is a permanent asset key, independent of placement.
const families: [string,string,string,number,number,number][] = [
 ['Retail','Cloth shop|Electronics shop|Bookshop|Provisions|Boutique','#c87047',1,14,2],
 ['Workplaces','Law office|Studio|Accountants|Design office|Co-working hub','#367679',3,17,3],
 ['Corporate','Bank headquarters|Telecom tower|Investment house|Insurance company|Energy company','#254956',7,23,3],
 ['Hospitality','Guest house|Suites|Beach hotel|Business hotel|Lodge','#d5a55a',4,20,0],
 ['Housing','Apartment|Maisonette|Courtyard flats|Serviced flats|Residence','#b57756',2,16,0],
 ['Food','Bakery|Restaurant|Cafe|Buka|Grill house','#c1553f',1,14,2],
 ['Care','Clinic|Pharmacy|Dental practice|Medical centre|Laboratory','#308e87',2,17,1],
 ['Education','Primary school|Training centre|College|Research institute|Library','#917045',2,18,1],
 ['Civic','Town hall|Ministry|Court annex|Post office|Public records','#62777a',3,20,3],
 ['Industry','Warehouse|Workshop|Cold store|Print works|Depot','#536375',1,23,2],
 ['Leisure','Clubhouse|Cinema|Gym|Gallery|Event centre','#86575d',2,19,2],
 ['Services','Salon|Tailor|Laundry|Travel agency|Repair shop','#657944',1,14,2]
]
const forms=['Arcade','Shade fins','Deep canopy','Corner screen','Stepped parapet']
export const capitalTypes=families.flatMap(([family,uses,trim,base,width,core],group)=>
 Array.from({length:25},(_,i)=>{
   const form=i%5,use=Math.floor(i/5), code=group*25+i
   return {id:'KC-'+String(code+1).padStart(3,'0'),family,core,form,trim,
    name:uses.split('|')[use]!+' · '+forms[form]!,use:uses.split('|')[use]!,
    paint:['#e2b38d','#ecdcbc','#c6d2c6','#efe2cd','#d3aaa1'][(form+group+use)%5]!,
    width:width+use*2+form,depth:14+((3*use+form+group)%9),floors:base+(use+form)%Math.min(base+1,5),bays:3+use, rise:3.3}
 }))
