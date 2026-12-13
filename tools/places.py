import zipfile,base64,gzip,json,collections
groups=collections.defaultdict(list)
with zipfile.ZipFile('cities500.zip') as z:
 for line in z.open('cities500.txt'):
  r=line.decode().split('\t')
  if len(r)<10 or not r[8]:continue
  lat,lon=map(float,r[4:6])
  groups[int(lat//1)].append([round(lat*100000),round(lon*100000),r[1],r[8]])
with open('vendor/cities.js','w') as out:
 out.write('const townBands='+json.dumps({k:base64.b64encode(gzip.compress(json.dumps(rows,ensure_ascii=False,separators=(',',':')).encode(),mtime=0)).decode() for k,rows in groups.items()})+';\n')
print(sum(map(len,groups.values())))
