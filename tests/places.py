"""Exercise GeoNames conversion and exact-row enrichment using synthetic data."""
import base64
import gzip
import json
from pathlib import Path
import subprocess
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parents[1]
GENERATOR = ROOT / "tools/places.py"

def read_index(path):
    data = path.read_text().strip()
    bands = json.loads(data.removeprefix("const townBands=").removesuffix(";"))
    return [r for val in bands.values() for r in json.loads(gzip.decompress(base64.b64decode(val)))]

def source_row(name, lat, lon, country, admin):
    return "\t".join(["1",name,name,"",str(lat),str(lon),"P","PPL",country,"",admin]) + "\n"

with tempfile.TemporaryDirectory() as temp:
    work = Path(temp)
    (work/"vendor").mkdir()
    index = work/"vendor/cities.js"
    cities = work/"cities500.zip"
    adm = work/"admin1CodesASCII.txt"
    adm.write_text("MY.01\tPahang\tPahang\t1\nMY.02\tJohor\tJohor\t2\n")
    with zipfile.ZipFile(cities, "w") as z:
        z.writestr("cities500.txt", source_row("Kuala Rompin",2.81,103.48,"MY","01") +
                   source_row("Twin",2.82,103.48,"MY","01") +
                   source_row("Twin",2.82,103.48,"MY","02") +
                   source_row("No code",2.83,103.48,"MY","00"))
    cmd = ["python3",str(GENERATOR),"--cities",str(cities),"--admin1",str(adm)]
    subprocess.run(cmd,cwd=work,check=True)
    rows = read_index(index)
    assert rows[0] == [281000,10348000,"Kuala Rompin","MY","Pahang"]
    assert [r[-1] for r in rows[1:]] == ["","",""]
    old = [[281000,10348000,"Kuala Rompin","MY"],[282000,10348000,"Twin","MY"],
           [284000,10348000,"Unmatched","MY"]]
    encoded = base64.b64encode(gzip.compress(json.dumps(old).encode())).decode()
    index.write_text("const townBands=" + json.dumps({"2":encoded}) + ";\n")
    subprocess.run(cmd+["--preserve-index"],cwd=work,check=True)
    enriched=read_index(index)
    assert [r[:4] for r in enriched] == old
    assert [r[4] for r in enriched] == ["Pahang","",""]
print("GeoNames generator and exact-match preservation passed")
