# Deploys メロのピアノ to Cloudflare Pages (project "melo-piano") with its D1 database.
# Needs a Cloudflare API token (Account: Cloudflare Pages Edit, Account: D1 Edit).
# In the Claude cloud environment the token is injected by the network proxy; elsewhere set CLOUDFLARE_API_TOKEN.
import json, os, re, subprocess, sys
here = os.path.dirname(os.path.abspath(__file__))
TOKEN = os.environ.get("CLOUDFLARE_API_TOKEN") or "proxy-injected"
API = "https://api.cloudflare.com/client/v4"
NAME = "melo-piano"

def cf(method, path, body=None):
    cmd = ["curl", "-sS", "-X", method, "-H", "Authorization: Bearer " + TOKEN, "-H", "Content-Type: application/json", API + path]
    if body is not None: cmd += ["--data", json.dumps(body)]
    out = json.loads(subprocess.check_output(cmd))
    if not out.get("success"): raise SystemExit("Cloudflare API error on %s %s: %s" % (method, path, out.get("errors")))
    return out["result"]

acct = os.environ.get("CLOUDFLARE_ACCOUNT_ID")
if not acct:
    accts = cf("GET", "/accounts")
    if not accts: raise SystemExit("この トークンで 使える アカウントが ありません")
    acct = accts[0]["id"]; print("account:", accts[0]["name"])
# D1 database (create once)
dbs = cf("GET", "/accounts/%s/d1/database?name=%s" % (acct, NAME))
db = next((d for d in dbs if d["name"] == NAME), None) or cf("POST", "/accounts/%s/d1/database" % acct, {"name": NAME})
uuid = db.get("uuid") or db.get("id")
toml = os.path.join(here, "wrangler.toml"); t = open(toml).read()
t2 = re.sub(r'database_id = "[^"]*"', 'database_id = "%s"' % uuid, t)
if t2 != t: open(toml, "w").write(t2)
print("database:", NAME, uuid)
# Pages project (create once)
try: cf("GET", "/accounts/%s/pages/projects/%s" % (acct, NAME))
except SystemExit:
    cf("POST", "/accounts/%s/pages/projects" % acct, {"name": NAME, "production_branch": "main"}); print("project created")
# build + deploy
subprocess.check_call([sys.executable, os.path.join(here, "build.py")])
env = dict(os.environ, CLOUDFLARE_API_TOKEN=TOKEN, CLOUDFLARE_ACCOUNT_ID=acct, WRANGLER_SEND_METRICS="false")
subprocess.check_call(["npx", "wrangler", "pages", "deploy", "public", "--project-name", NAME, "--branch", "main", "--commit-dirty=true"], cwd=here, env=env)
print("URL: https://%s.pages.dev" % NAME)
