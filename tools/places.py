import argparse
import base64
import collections
import gzip
import json
import pathlib
import zipfile

parser = argparse.ArgumentParser(description="Build the offline GeoNames town and region index.")
parser.add_argument("--cities", default="cities500.zip", type=pathlib.Path)
parser.add_argument("--admin1", default="admin1CodesASCII.txt", type=pathlib.Path)
parser.add_argument("--preserve-index", action="store_true",
                    help="Keep all existing coordinates, names and order; enrich exact matches only.")
args = parser.parse_args()
target = pathlib.Path("vendor/cities.js")
admins = {}
for line in args.admin1.read_text(encoding="utf-8").splitlines():
    fields = line.split("\t")
    if len(fields) >= 2:
        admins[fields[0]] = fields[1]
groups = collections.defaultdict(list)
regions = collections.defaultdict(set)
with zipfile.ZipFile(args.cities) as z:
    for line in z.open("cities500.txt"):
        r = line.decode("utf-8").rstrip("\r\n").split("\t")
        if len(r) < 11 or not r[8]:
            continue
        lat, lon = map(float, r[4:6])
        town = [round(lat * 100000), round(lon * 100000), r[1], r[8]]
        region = admins.get(r[8] + "." + r[10], "")
        regions[tuple(town)].add(region)
        if not args.preserve_index:
            groups[int(lat // 1)].append(town)

if args.preserve_index:
    previous = target.read_text(encoding="utf-8")
    prefix = "const townBands="
    if not previous.startswith(prefix) or not previous.rstrip().endswith(";"):
        raise ValueError("Unexpected town index format")
    bands = json.loads(previous[len(prefix):].strip().removesuffix(";"))
    for band, compressed in bands.items():
        for row in json.loads(gzip.decompress(base64.b64decode(compressed))):
            groups[band].append(row[:4])

# Refuse ambiguous matches both when enriching and when fully refreshing.
for rows in groups.values():
    for row in rows:
        matches = regions.get(tuple(row), set())
        row.append(next(iter(matches)) if len(matches) == 1 else "")

encoded = {k: base64.b64encode(gzip.compress(
    json.dumps(rows, ensure_ascii=False, separators=(",", ":")).encode("utf-8"),
    mtime=0)).decode("ascii") for k, rows in groups.items()}
target.write_text("const townBands=" + json.dumps(encoded) + ";\n", encoding="utf-8")
all_rows = [row for rows in groups.values() for row in rows]
print(f"{len(all_rows)} towns; {sum(bool(row[4]) for row in all_rows)} with region")
