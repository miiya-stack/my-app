# Publishes メロのピアノ as ONE Cloudflare Worker (page + API + uploads) with its D1 database.
# Uses only the Cloudflare API with an API token (Account: Workers Scripts Edit, D1 Edit).
# In the Claude cloud environment the token is injected by the network proxy.
#   python3 cloudflare/deploy_worker.py            -> publish
#   python3 cloudflare/deploy_worker.py --stage    -> only prepare .worker/ (for local `wrangler dev`)
import json, os, re, shutil, subprocess, sys
here = os.path.dirname(os.path.abspath(__file__))
API = "https://api.cloudflare.com/client/v4"
NAME = os.environ.get("MELO_NAME", "melo-piano")
ACCT = os.environ.get("CLOUDFLARE_ACCOUNT_ID", "3cc6931646b1179d4670794d746c033e")
TOKEN = os.environ.get("CLOUDFLARE_API_TOKEN") or "proxy-injected"

def cf(method, path, body=None, form=None):
    cmd = ["curl", "-sS", "-X", method, "-H", "Authorization: Bearer " + TOKEN, API + path]
    if body is not None: cmd += ["-H", "Content-Type: application/json", "--data", json.dumps(body)]
    for f in form or []: cmd += ["-F", f]
    out = json.loads(subprocess.check_output(cmd))
    if not out.get("success"): raise SystemExit("Cloudflare API error on %s %s: %s" % (method, path, out.get("errors")))
    return out["result"]

# 1) stage the modules with simple names
subprocess.check_call([sys.executable, os.path.join(here, "build.py")], stdout=subprocess.DEVNULL)
st = os.path.join(here, ".worker"); shutil.rmtree(st, ignore_errors=True); os.makedirs(st)
w = open(os.path.join(here, "worker.js")).read().replace("./functions/api/[[path]].js", "./api.js").replace("./functions/_blob/[id].js", "./blob.js")
open(os.path.join(st, "worker.js"), "w").write(w)
shutil.copy(os.path.join(here, "functions/api/[[path]].js"), os.path.join(st, "api.js"))
shutil.copy(os.path.join(here, "functions/_blob/[id].js"), os.path.join(st, "blob.js"))
shutil.copy(os.path.join(here, "public/index.html"), os.path.join(st, "index.html"))
shutil.copy(os.path.join(here, "public/thumb.png"), os.path.join(st, "thumb.png"))
EXTRA = ["apple-touch-icon.png", "icon-192.png", "icon-512.png", "favicon.png", "manifest.webmanifest"]
for f in EXTRA: shutil.copy(os.path.join(here, "public", f), os.path.join(st, f))
toml = open(os.path.join(here, "wrangler.toml")).read()
dbid = re.search(r'database_id = "([^"]*)"', toml).group(1)
open(os.path.join(st, "wrangler.toml"), "w").write('name = "%s"\nmain = "worker.js"\ncompatibility_date = "2024-11-01"\nrules = [{ type = "Text", globs = ["**/*.html", "**/*.webmanifest"] }, { type = "Data", globs = ["**/*.png"] }]\n\n[[d1_databases]]\nbinding = "DB"\ndatabase_name = "%s"\ndatabase_id = "%s"\n' % (NAME, NAME, dbid))
if "--stage" in sys.argv: print("staged", st); sys.exit(0)

# 2) D1 database (create once)
dbs = cf("GET", "/accounts/%s/d1/database?name=%s" % (ACCT, NAME))
db = next((d for d in dbs if d["name"] == NAME), None) or cf("POST", "/accounts/%s/d1/database" % ACCT, {"name": NAME})
dbid = db.get("uuid") or db.get("id")
# 3) upload the script
meta = {"main_module": "worker.js", "compatibility_date": "2024-11-01", "bindings": [{"type": "d1", "name": "DB", "id": dbid}]}
mp = os.path.join(st, "metadata.json"); open(mp, "w").write(json.dumps(meta))
cf("PUT", "/accounts/%s/workers/scripts/%s" % (ACCT, NAME), form=[
    "metadata=@%s;type=application/json" % mp,
    "worker.js=@%s;type=application/javascript+module;filename=worker.js" % os.path.join(st, "worker.js"),
    "api.js=@%s;type=application/javascript+module;filename=api.js" % os.path.join(st, "api.js"),
    "blob.js=@%s;type=application/javascript+module;filename=blob.js" % os.path.join(st, "blob.js"),
    "index.html=@%s;type=text/plain;filename=index.html" % os.path.join(st, "index.html"),
    "thumb.png=@%s;type=application/octet-stream;filename=thumb.png" % os.path.join(st, "thumb.png"),
] + ["%s=@%s;type=%s;filename=%s" % (f, os.path.join(st, f), "text/plain" if f.endswith(".webmanifest") else "application/octet-stream", f) for f in EXTRA])
print("script uploaded")
# 4) public address on workers.dev
cf("POST", "/accounts/%s/workers/scripts/%s/subdomain" % (ACCT, NAME), {"enabled": True, "previews_enabled": False})
try: sub = cf("GET", "/accounts/%s/workers/subdomain" % ACCT)["subdomain"]; print("URL: https://%s.%s.workers.dev" % (NAME, sub))
except SystemExit as e: print("published (workers.dev subdomain could not be read: %s)" % e)
