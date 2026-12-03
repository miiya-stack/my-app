# Builds public/ for Cloudflare Pages from the main app (../index.html) + shim.js
import os,shutil,re
here=os.path.dirname(os.path.abspath(__file__));root=os.path.dirname(here)
s=open(os.path.join(root,'index.html'),encoding='utf-8').read()
s='\n'.join(l for l in s.split('\n') if 'artifact-thumbnail' not in l)
i=s.index('</title>')+len('</title>')
s=s[:i]+'\n<meta property="og:title" content="メロのピアノ">\n<meta property="og:description" content="こどもの ピアノれんしゅう">\n<meta property="og:image" content="/thumb.png">\n<meta name="twitter:card" content="summary_large_image">'+s[i:]
shim=open(os.path.join(here,'shim.js'),encoding='utf-8').read()
k=s.index('<script>')
s=s[:k]+'<script>\n'+shim+'\n</script>\n'+s[k:]
out=os.path.join(here,'public');os.makedirs(out,exist_ok=True)
open(os.path.join(out,'index.html'),'w',encoding='utf-8').write(s)
shutil.copy(os.path.join(root,'thumb.png'),os.path.join(out,'thumb.png'))
open(os.path.join(out,'_headers'),'w').write("/\n  Cache-Control: no-cache\n/index.html\n  Cache-Control: no-cache\n")
print('built',len(s))
