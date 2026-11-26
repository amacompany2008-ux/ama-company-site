# Builds the site from _source/ama-site.html. Run from the repo root:  python3 _source/build.py
# Writes index.html and data/seed.json (the built-in catalog the dashboard starts from).
# Needs python3 and node. Images (*.jpg) referenced by the source must sit in the repo root.
import re, os, json, shutil, subprocess, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
src = open('_source/ama-site.html', encoding='utf-8').read()

imgs = sorted(set(re.findall(r'[\w-]+\.jpg', src)))
missing = [i for i in imgs if not os.path.exists(i)]
if missing:
    sys.exit('missing images in repo root: ' + ', '.join(missing))

head = '<!doctype html>\n<html lang="ar" dir="rtl">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n<meta name="description" content="إكسسوارات المطابخ وغرف النوم وبديل الحجر في نابلس، مع توصيل لكل مدن الضفة والقدس والداخل.">\n<style>:root{padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)}body{margin:0}img{max-width:100%}[hidden]{display:none!important}</style>\n'
i = src.index('</style>') + len('</style>')
open('index.html', 'w', encoding='utf-8').write(head + src[:i] + '\n</head>\n<body>\n' + src[i:] + '\n</body>\n</html>\n')
print('built index.html,', len(imgs), 'images referenced')

# Seed for the dashboard: the built-in products with stable ids. Product links (/p/<id>/) are served by functions/p.
a = src.index('let CATS=['); b = src.index('const saleNow')
js = src[a:b] + '\nprocess.stdout.write(JSON.stringify({cats:CATS,products:P.map(p=>({id:slug(p),...p})),settings:{showPrices:SHOW_PRICES,sale:SALE}}));'
data = json.loads(subprocess.run(['node', '-e', js], capture_output=True, text=True, check=True).stdout)
os.makedirs('data', exist_ok=True)
json.dump(data, open('data/seed.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
shutil.rmtree('p', ignore_errors=True)
print('seed', len(data['products']), 'products')
