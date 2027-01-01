"""Joins neighbouring tiles and address lists into fewer files."""
import glob, gzip, json, os, re, struct
from collections import defaultdict

for f in glob.glob("site/data/[ka]*.*"):
    os.remove(f)
groups, keys = defaultdict(list), []
for f in glob.glob("teile/t*.bin"):
    k = int(re.findall(r"t(\d+)\.bin", f)[0]); keys.append(k)
    groups[k // 200 * 100 + k % 100 // 2].append((k, open(f, "rb").read()))
for g, tiles in groups.items():
    with open(f"site/data/k{g}.bin", "wb") as out:
        out.write(struct.pack("<I", len(tiles)) + b"".join(struct.pack("<II", k, len(b)) for k, b in tiles) + b"".join(b for _, b in tiles))
parts = defaultdict(dict)
for f in glob.glob("teile/a*.json"):
    parts[int(re.findall(r"a(\d+)\.json", f)[0]) // 5].update(json.load(open(f)))
for k, v in parts.items():
    open(f"site/data/adr{k}.bin", "wb").write(gzip.compress(json.dumps(v, separators=(",", ":")).encode(), 9, mtime=0))
json.dump(sorted(keys), open("site/data/kacheln.json", "w"))
s = [os.path.getsize(f) for f in glob.glob("site/data/k*.bin")]
print(len(os.listdir("site/data")), "files, largest", max(s) / 1e6, "all", sum(os.path.getsize("site/data/" + f) for f in os.listdir("site/data")) / 1e6, "MB")
