import csv,json
a={r['ident']:r for r in csv.DictReader(open('/tmp/vayu-airports.csv')) if r['scheduled_service']=='yes' and r['type'] in ['large_airport','medium_airport']}
b={}
for r in csv.DictReader(open('/tmp/vayu-runways.csv')):
 k=r['airport_ident']
 if k not in a or r['closed']=='1' or not r['length_ft']:continue
 l=round(float(r['length_ft'])*.3048)
 if l<1600 or (k in b and b[k][6]>=l):continue
 d=a[k]
 try:b[k]=[d['iata_code'] or k,d['municipality'] or d['name'],d['iso_country'],*[round(float(r['le_'+x]),6) for x in ['latitude_deg','longitude_deg']],float(r['le_heading_degT']),l,round(float(r['width_ft'] or '150')*.3048),r['le_ident'],k,d['name']]
 except ValueError:pass
print(len(b),b.get('VIDP'))
json.dump(sorted(b.values(),key=lambda x:(x[2]!='IN',-x[6])),open('airports.json','w'),separators=(',',':'))
