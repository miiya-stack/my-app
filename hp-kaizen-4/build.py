# -*- coding: utf-8 -*-
"""HP改善練習4（耳鼻科）: clinics.py のデータから各リニューアル案サイトを生成する。
使い方:  python3 build.py   → sites/<slug>/index.html と index.html を出力
"""
import json
import os
import urllib.parse
from html import escape as h

from photos import PHOTOS, PLACEHOLDERS
from clinics import CLINICS, SAFETY

ROOT = os.path.dirname(os.path.abspath(__file__))
DAYS = ["月", "火", "水", "木", "金", "土", "日"]

FONTS = {
    "round": ("'Zen Maru Gothic'", "Zen+Maru+Gothic:wght@500;700", "'Jost'", "Jost:wght@400;500"),
    "serif": ("'Shippori Mincho'", "Shippori+Mincho:wght@500;700", "'Cormorant Garamond'", "Cormorant+Garamond:ital,wght@0,500;1,500"),
    "sans": ("'Noto Sans JP'", "", "'Jost'", "Jost:wght@400;500"),
}

ICONS = {  # シンプルな線画アイコン（currentColor）
    "ear": '<path d="M8 15a6 6 0 1 1 12 0c0 3-2 4-3 6s-1 4-3.5 4A3.5 3.5 0 0 1 10 21.5"/><path d="M14 15a2 2 0 1 1 3 1.7"/>',
    "nose": '<path d="M16 6c-1 5-5 9-5 13a3 3 0 0 0 3 3h1"/><path d="M17 22h1a3 3 0 0 0 0-6"/><circle cx="13.5" cy="21" r=".6"/>',
    "throat": '<path d="M10 6c0 6 2 8 2 12v8"/><path d="M22 6c0 6-2 8-2 12v8"/><path d="M13 14h6"/>',
    "dizzy": '<path d="M16 16m-2 0a2 2 0 1 0 4 0a4 4 0 1 0-8 0a6 6 0 1 0 12 0a8 8 0 1 0-16 0"/>',
    "sleep": '<path d="M21 19A9 9 0 1 1 13 7a7 7 0 0 0 8 12z"/><path d="M19 7h4l-4 4h4"/>',
    "kids": '<circle cx="16" cy="11" r="4"/><path d="M8 26c0-5 3.5-8 8-8s8 3 8 8"/>',
    "uro": '<path d="M16 5c4 6 7 9 7 13a7 7 0 0 1-14 0c0-4 3-7 7-13z"/>',
    "fever": '<path d="M14 5a2 2 0 0 1 4 0v12a5 5 0 1 1-4 0z"/><path d="M16 12v8"/>',
    "life": '<path d="M5 17h5l2-5 4 10 3-7 2 2h6"/>',
    "mind": '<path d="M16 26S6 20 6 12a5 5 0 0 1 10-1 5 5 0 0 1 10 1c0 8-10 14-10 14z"/>',
    "home": '<path d="M5 15 16 6l11 9"/><path d="M8 13v12h16V13"/><path d="M14 25v-6h4v6"/>',
    "cataract": '<path d="M3 16s5-8 13-8 13 8 13 8-5 8-13 8S3 16 3 16z"/><circle cx="16" cy="16" r="4" fill="currentColor" opacity=".25"/><circle cx="16" cy="16" r="4"/>',
    "retina": '<path d="M3 16s5-8 13-8 13 8 13 8-5 8-13 8S3 16 3 16z"/><path d="M12 16q2-3 4 0t4 0"/>',
    "glaucoma": '<circle cx="16" cy="16" r="11"/><path d="M16 5a11 11 0 0 1 11 11H16z" fill="currentColor" opacity=".3"/>',
    "dry": '<path d="M3 16s5-8 13-8 13 8 13 8-5 8-13 8S3 16 3 16z"/><path d="M16 22c-2 0-3-1.5-3-3s3-5 3-5 3 3.5 3 5-1 3-3 3z"/>',
    "myopia": '<circle cx="10" cy="17" r="5"/><circle cx="22" cy="17" r="5"/><path d="M15 17h2M5 15 3 11M27 15l2-4"/>',
    "lid": '<path d="M3 18s5-6 13-6 13 6 13 6"/><path d="M6 15l-2-3M11 13l-1-3M16 12V9M21 13l1-3M26 15l2-3"/>',
    "dental": '<path d="M10 6c-3 0-5 3-4 7l2 11c.5 2 3 2 3.5 0l1.5-6h6l1.5 6c.5 2 3 2 3.5 0l2-11c1-4-1-7-4-7-2 0-3 1-5 1s-3-1-5-1z"/>',
}


def icon(key, size=28):
    return (f'<svg viewBox="0 0 32 32" width="{size}" height="{size}" fill="none" stroke="currentColor" '
            f'stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{ICONS.get(key, ICONS["ear"])}</svg>')


# ---------------------------------------------------------------- hero art
def motif_svg(m):
    if m == "drop":
        return '''<svg viewBox="0 0 400 400" class="art" aria-hidden="true">
<defs><linearGradient id="g1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--accent)"/><stop offset="1" stop-color="var(--primary)"/></linearGradient></defs>
<g fill="none" stroke="var(--accent)" stroke-width="1.5" opacity=".55">
<ellipse cx="200" cy="330" rx="60" ry="14"/><ellipse cx="200" cy="330" rx="110" ry="26" opacity=".7"/><ellipse cx="200" cy="330" rx="165" ry="40" opacity=".4"/></g>
<path d="M200 40C200 40 120 150 120 215a80 80 0 0 0 160 0C280 150 200 40 200 40z" fill="url(#g1)"/>
<path d="M165 200a40 40 0 0 0 25 50" stroke="#fff" stroke-width="10" stroke-linecap="round" fill="none" opacity=".55"/>
<circle cx="300" cy="90" r="10" fill="var(--accent)" opacity=".6"/><circle cx="95" cy="120" r="6" fill="var(--accent)" opacity=".5"/></svg>'''
    if m == "sakura":
        petal = lambda x, y, r, s, o: f'<g transform="translate({x} {y}) rotate({r}) scale({s})" opacity="{o}"><path d="M0 0c-8-10-6-22 0-26 6 4 8 16 0 26z" fill="var(--accent)"/></g>'
        flower = ''.join(f'<path d="M0 0c-14-16-10-36 0-42 10 6 14 26 0 42z" fill="var(--accent)" transform="rotate({a})"/>' for a in range(0, 360, 72))
        return f'''<svg viewBox="0 0 1200 300" class="art art-wide" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
<path d="M0 230 Q150 190 300 230 T600 230 T900 230 T1200 230 V300 H0z" fill="var(--primary)" opacity=".10"/>
<path d="M0 255 Q150 215 300 255 T600 255 T900 255 T1200 255 V300 H0z" fill="var(--primary)" opacity=".16"/>
<g transform="translate(1060 90)">{flower}<circle r="7" fill="#fff"/></g>
<g transform="translate(130 70) scale(.6)">{flower}<circle r="7" fill="#fff"/></g>
{petal(300,60,20,1,.7)}{petal(420,130,-30,.8,.5)}{petal(860,60,50,.9,.6)}{petal(960,170,-10,.7,.5)}{petal(220,170,70,.7,.4)}{petal(700,40,-60,.6,.5)}</svg>'''
    if m == "dual":
        return '''<svg viewBox="0 0 400 400" class="art" aria-hidden="true">
<circle cx="160" cy="200" r="120" fill="var(--primary)" opacity=".92"/>
<circle cx="250" cy="200" r="120" fill="var(--accent)" opacity=".85" style="mix-blend-mode:multiply"/>
<text x="110" y="210" fill="#fff" font-size="22" font-family="var(--head)" text-anchor="middle">泌尿器科</text>
<text x="300" y="210" fill="#fff" font-size="22" font-family="var(--head)" text-anchor="middle">耳鼻咽喉科</text>
<circle cx="205" cy="200" r="5" fill="#fff"/></svg>'''
    if m == "seigaiha":
        return '''<svg class="pattern" aria-hidden="true"><defs><pattern id="sg" width="60" height="30" patternUnits="userSpaceOnUse">
<g fill="none" stroke="currentColor" stroke-width="1"><circle cx="30" cy="30" r="28"/><circle cx="30" cy="30" r="20"/><circle cx="30" cy="30" r="12"/>
<circle cx="0" cy="15" r="28"/><circle cx="0" cy="15" r="20"/><circle cx="0" cy="15" r="12"/><circle cx="60" cy="15" r="28"/><circle cx="60" cy="15" r="20"/><circle cx="60" cy="15" r="12"/></g></pattern></defs>
<rect width="100%" height="100%" fill="url(#sg)"/></svg>'''
    if m == "lines":
        lines = ''.join(f'<path d="M{-200+i*40} 600 L{400+i*40} 0" stroke="currentColor" stroke-width="1" opacity="{0.25 if i%3 else 0.6}"/>' for i in range(30))
        return f'<svg class="pattern" viewBox="0 0 1200 600" preserveAspectRatio="xMidYMid slice" aria-hidden="true">{lines}</svg>'
    if m == "leaf":
        leaf = lambda x, y, r, s, c, o: f'<g transform="translate({x} {y}) rotate({r}) scale({s})" opacity="{o}"><path d="M0 0C40-40 110-40 150 0 110 40 40 40 0 0z" fill="{c}"/><path d="M5 0H140" stroke="#fff" stroke-width="2" opacity=".5"/></g>'
        return f'''<svg viewBox="0 0 400 400" class="art" aria-hidden="true">
<circle cx="210" cy="200" r="150" fill="var(--soft)"/>
{leaf(90,250,-40,1.3,"var(--primary)",.95)}{leaf(150,230,-75,1,"var(--accent)",.9)}{leaf(200,250,-15,1.1,"#7fae8e",.9)}{leaf(230,120,30,.6,"var(--primary)",.5)}
<circle cx="300" cy="110" r="26" fill="var(--accent)" opacity=".5"/></svg>'''
    if m == "citrus":
        def slice_(x, y, r, o):
            segs = ''.join(f'<path d="M0 0 L{r*0.82*__import__("math").cos(a*0.6283):.1f} {r*0.82*__import__("math").sin(a*0.6283):.1f} A{r*0.82} {r*0.82} 0 0 1 {r*0.82*__import__("math").cos((a+1)*0.6283):.1f} {r*0.82*__import__("math").sin((a+1)*0.6283):.1f}z" fill="#ffd9a8" stroke="var(--primary)" stroke-width="3"/>' for a in range(10))
            return f'<g transform="translate({x} {y})" opacity="{o}"><circle r="{r}" fill="var(--primary)"/><circle r="{r*0.9}" fill="#fff4e4"/>{segs}<circle r="{r*0.08}" fill="#fff"/></g>'
        lf = '<path d="M0 0C20-30 60-30 80 0 60 30 20 30 0 0z" fill="var(--accent)"/>'
        return f'''<svg viewBox="0 0 1200 300" class="art art-wide" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
{slice_(1080,120,90,.9)}<g transform="translate(1000 40) rotate(-30)">{lf}</g>{slice_(120,210,60,.75)}<g transform="translate(160 120) rotate(40) scale(.7)">{lf}</g>
<circle cx="980" cy="250" r="14" fill="var(--primary)" opacity=".4"/><circle cx="260" cy="70" r="10" fill="var(--accent)" opacity=".5"/></svg>'''
    if m == "forest":
        tree = lambda x, s, c: f'<g transform="translate({x} 330) scale({s})"><path d="M0 -200 L60 -60 H30 L80 20 H-80 L-30 -60 H-60z" fill="{c}"/><rect x="-7" y="20" width="14" height="30" fill="#6b5235"/></g>'
        return f'''<svg viewBox="0 0 400 400" class="art" aria-hidden="true">
<circle cx="290" cy="110" r="40" fill="var(--accent)" opacity=".9"/>
<path d="M0 360 Q200 300 400 360 V400 H0z" fill="var(--soft)"/>
{tree(110,.9,"var(--primary)")}{tree(200,1.15,"var(--dark)")}{tree(290,.8,"#5c8a68")}
<circle cx="80" cy="90" r="4" fill="var(--accent)"/><circle cx="340" cy="200" r="3" fill="var(--accent)"/></svg>'''
    if m == "harbor":
        return '''<svg viewBox="0 0 1200 300" class="art art-wide" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
<circle cx="1040" cy="110" r="56" fill="var(--accent)" opacity=".85"/>
<g fill="none" stroke="var(--primary)" stroke-width="2" opacity=".35">
<path d="M0 220 q40-18 80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0"/>
<path d="M0 250 q40-18 80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0" opacity=".7"/></g>
<path d="M0 270 Q300 240 600 270 T1200 270 V300 H0z" fill="var(--primary)" opacity=".14"/>
<g transform="translate(150 175)"><path d="M0 30h90l-15 20H15z" fill="var(--primary)"/><path d="M45 28V-30l35 50z" fill="#fff" stroke="var(--primary)" stroke-width="2"/><path d="M42 28V-15L15 20z" fill="var(--accent)"/></g>
<g fill="var(--primary)" opacity=".4"><path d="M860 70q8-6 16 0q8-6 16 0" fill="none" stroke="var(--primary)" stroke-width="2"/><path d="M920 40q6-5 12 0q6-5 12 0" fill="none" stroke="var(--primary)" stroke-width="2"/></g></svg>'''
    if m == "camellia":
        petals = ''.join(f'<ellipse cx="0" cy="-48" rx="38" ry="52" fill="var(--primary)" opacity="{0.95 if i%2 else 0.85}" transform="rotate({a})"/>' for i, a in enumerate(range(0, 360, 72)))
        stam = ''.join(f'<line x1="0" y1="0" x2="{18*__import__("math").cos(a/57.3):.1f}" y2="{18*__import__("math").sin(a/57.3):.1f}" stroke="#f3d27a" stroke-width="3"/>' for a in range(0, 360, 30))
        leaf = '<path d="M0 0C30-40 100-40 130 0 100 40 30 40 0 0z" fill="var(--accent)"/><path d="M5 0H120" stroke="#fff" stroke-width="2" opacity=".4"/>'
        return f'''<svg viewBox="0 0 400 400" class="art" aria-hidden="true">
<circle cx="200" cy="200" r="170" fill="var(--soft)"/>
<g transform="translate(250 300) rotate(-20)">{leaf}</g><g transform="translate(90 290) rotate(-150)">{leaf}</g>
<g transform="translate(200 190)">{petals}<circle r="26" fill="#fbe6a5"/>{stam}</g>
<circle cx="330" cy="90" r="16" fill="var(--primary)" opacity=".5"/><circle cx="70" cy="110" r="8" fill="var(--accent)" opacity=".5"/></svg>'''
    if m == "iris":
        rings = ''.join(f'<circle cx="900" cy="300" r="{r}" fill="none" stroke="currentColor" stroke-width="{1.5 if i%3 else 3}" opacity="{0.5 if i%3 else 0.9}"/>' for i, r in enumerate(range(40, 600, 28)))
        rays = ''.join(f'<line x1="900" y1="300" x2="{900+260*__import__("math").cos(a/57.3):.0f}" y2="{300+260*__import__("math").sin(a/57.3):.0f}" stroke="currentColor" stroke-width="1" opacity=".35"/>' for a in range(0, 360, 10))
        return f'<svg class="pattern" viewBox="0 0 1200 600" preserveAspectRatio="xMidYMid slice" aria-hidden="true">{rings}{rays}</svg>'
    if m == "bubbles":
        pts = [(70,80,46,"accent",.8),(150,210,22,"primary",.5),(40,250,14,"accent",.9),(250,60,10,"primary",.4),
               (1130,90,58,"accent",.85),(1040,200,26,"primary",.55),(1160,240,16,"primary",.35),(960,60,12,"accent",.8),(330,250,8,"accent",.9),(880,250,9,"primary",.4)]
        cs = ''.join(f'<circle cx="{x}" cy="{y}" r="{r}" fill="var(--{c})" opacity="{o}"/>' for x, y, r, c, o in pts)
        return f"""<svg viewBox="0 0 1200 300" class="art art-wide" preserveAspectRatio="xMidYMid slice" aria-hidden="true">{cs}
<path d="M0 285 Q300 260 600 285 T1200 285 V300 H0z" fill="var(--primary)" opacity=".12"/></svg>"""
    if m == "rounds":
        return """<svg viewBox="0 0 400 400" class="art" aria-hidden="true">
<circle cx="200" cy="205" r="160" fill="var(--soft)"/>
<circle cx="160" cy="180" r="92" fill="var(--accent)" opacity=".85"/>
<circle cx="250" cy="235" r="70" fill="var(--primary)" opacity=".9"/>
<circle cx="285" cy="120" r="28" fill="var(--primary)" opacity=".35"/>
<circle cx="110" cy="300" r="16" fill="var(--accent)"/><circle cx="330" cy="310" r="9" fill="var(--dark)" opacity=".5"/>
<path d="M120 170a50 50 0 0 1 60-45" stroke="#fff" stroke-width="8" stroke-linecap="round" fill="none" opacity=".6"/></svg>"""
    if m == "dots":
        dots = ''.join(f'<circle cx="{60+i*70}" cy="{60+j*70}" r="{6 if (i+j)%3 else 11}" fill="currentColor" opacity="{0.9 if (i*j)%4==0 else 0.45}"/>' for i in range(18) for j in range(9))
        return f'<svg class="pattern" viewBox="0 0 1200 600" preserveAspectRatio="xMidYMid slice" aria-hidden="true">{dots}</svg>'
    if m == "sky":
        bird = lambda x, y, s: f'<path transform="translate({x} {y}) scale({s})" d="M0 0q14-12 28 0q14-12 28 0" fill="none" stroke="var(--primary)" stroke-width="3.5" stroke-linecap="round"/>'
        return f"""<svg viewBox="0 0 400 400" class="art" aria-hidden="true">
<circle cx="200" cy="200" r="165" fill="var(--soft)"/>
<circle cx="285" cy="130" r="44" fill="var(--accent)" opacity=".9"/>
<path d="M70 250a40 40 0 0 1 70-30a50 50 0 0 1 95 10a35 35 0 0 1 20 66H85a35 35 0 0 1-15-46z" fill="#fff" stroke="var(--primary)" stroke-opacity=".15" stroke-width="2"/>
<path d="M40 330 Q200 290 360 330" stroke="var(--primary)" stroke-width="3" fill="none" opacity=".3"/>
{bird(120,120,1)}{bird(185,85,.7)}{bird(90,170,.55)}</svg>"""
    if m == "owl":
        return """<svg viewBox="0 0 400 400" class="art" aria-hidden="true">
<circle cx="200" cy="205" r="160" fill="var(--soft)"/>
<path d="M80 320 Q200 300 330 320" stroke="var(--accent)" stroke-width="10" stroke-linecap="round" fill="none"/>
<g transform="translate(200 210)">
<path d="M-80 -70 L-62 -118 L-30 -88 Q0 -100 30 -88 L62 -118 L80 -70 Q100 0 70 70 Q0 125 -70 70 Q-100 0 -80 -70z" fill="var(--primary)"/>
<path d="M-50 10 Q0 -10 50 10 Q45 75 0 90 Q-45 75 -50 10z" fill="#fff" opacity=".2"/>
<circle cx="-34" cy="-38" r="30" fill="#fff"/><circle cx="34" cy="-38" r="30" fill="#fff"/>
<circle cx="-30" cy="-36" r="13" fill="var(--dark)"/><circle cx="30" cy="-36" r="13" fill="var(--dark)"/>
<circle cx="-26" cy="-41" r="4" fill="#fff"/><circle cx="34" cy="-41" r="4" fill="#fff"/>
<path d="M-10 -12 L10 -12 L0 6z" fill="var(--accent)"/>
<path d="M-30 98 v14 M-18 98 v14 M18 98 v14 M30 98 v14" stroke="var(--accent)" stroke-width="5" stroke-linecap="round"/></g>
<circle cx="80" cy="100" r="8" fill="var(--accent)" opacity=".5"/><circle cx="330" cy="90" r="12" fill="var(--primary)" opacity=".3"/></svg>"""
    if m == "hills":
        heart = lambda x, y, s, c: f'<path transform="translate({x} {y}) scale({s})" d="M0 12C-14 0-22-8-22-17a11 11 0 0 1 22-4a11 11 0 0 1 22 4c0 9-8 17-22 29z" fill="{c}"/>'
        return f"""<svg viewBox="0 0 400 400" class="art" aria-hidden="true">
<circle cx="200" cy="200" r="165" fill="var(--soft)"/>
<path d="M90 140a28 28 0 0 1 50-14a36 36 0 0 1 66 12a24 24 0 0 1 2 46H100a24 24 0 0 1-10-44z" fill="#fff"/>
{heart(290,110,1.6,"var(--primary)")}{heart(320,165,.9,"var(--accent)")}{heart(255,170,.6,"var(--primary)")}
<path d="M35 300 Q120 220 220 290 T370 285 V330 Q200 380 35 320z" fill="#8cc06b"/>
<path d="M40 320 Q160 260 260 315 T365 310 V335 Q200 385 45 335z" fill="#5fa04a"/></svg>"""
    if m == "heart":
        return """<svg viewBox="0 0 400 400" class="art" aria-hidden="true">
<circle cx="200" cy="200" r="165" fill="var(--soft)"/>
<path transform="translate(185 205) rotate(-12)" d="M0 95C-70 45-110 5-110-40a55 55 0 0 1 110-20a55 55 0 0 1 110 20c0 45-40 85-110 135z" fill="var(--primary)" opacity=".92"/>
<path transform="translate(240 215) rotate(14) scale(.62)" d="M0 95C-70 45-110 5-110-40a55 55 0 0 1 110-20a55 55 0 0 1 110 20c0 45-40 85-110 135z" fill="var(--accent)" opacity=".92"/>
<path d="M115 160a40 40 0 0 1 40-35" stroke="#fff" stroke-width="9" stroke-linecap="round" fill="none" opacity=".55"/>
<circle cx="330" cy="95" r="12" fill="var(--accent)" opacity=".6"/><circle cx="70" cy="300" r="8" fill="var(--primary)" opacity=".4"/></svg>"""
    return ""


def logo_mark(c):
    ch = c["short"][0]
    return (f'<span class="mark" aria-hidden="true"><svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="19" fill="var(--primary)"/>'
            f'<circle cx="20" cy="20" r="15.5" fill="none" stroke="var(--accent)" stroke-width="1"/>'
            f'<text x="20" y="26.5" text-anchor="middle" font-size="18" fill="#fff" font-family="var(--head)">{h(ch)}</text></svg></span>')


# ---------------------------------------------------------------- sections
def hours_table(c):
    head = ''.join(f'<th scope="col" data-day="{i}">{d}</th>' for i, d in enumerate(DAYS))
    rows = ''
    for label, t, marks in c["hours_rows"]:
        cells = ''.join(f'<td data-day="{i}" class="{"on" if m in "●▲" else "off"}">'
                        f'<span aria-label="{"診療" if m=="●" else ("時間変更あり" if m=="▲" else "休診")}">{m}</span></td>'
                        for i, m in enumerate(marks))
        rows += f'<tr><th scope="row"><span class="t-label">{h(label)}</span><span class="t-time">{h(t)}</span></th>{cells}</tr>'
    notes = ''.join(f'<li class="{"tbd" if "要確認" in n else ""}">{h(n)}</li>' for n in c["hours_notes"])
    return f'''<div class="table-wrap"><table class="hours"><caption class="sr">診療時間表</caption>
<thead><tr><th scope="col">診療時間</th>{head}</tr></thead><tbody>{rows}</tbody></table></div><ul class="notes">{notes}</ul>'''


def reserve_block(c):
    out = ''
    if c.get("reserve_cards"):
        out += '<div class="rcards">' + ''.join(
            f'<div class="rcard reveal"><p class="rc-t">{h(a)}</p><p class="rc-b">{h(b)}</p><p class="rc-s">{h(s)}</p></div>'
            for a, b, s in c["reserve_cards"]) + '</div>'
    if c.get("reserve_table"):
        rows = ''.join(f'<tr><th scope="row">{h(a)}</th><td>{h(b)}</td><td>{h(p)}</td></tr>' for a, b, p in c["reserve_table"])
        out += f'<div class="table-wrap"><table class="rtable"><thead><tr><th>受付方法</th><th>午前</th><th>午後</th></tr></thead><tbody>{rows}</tbody></table></div>'
    if c.get("reserve_note"):
        out += f'<p class="small">{h(c["reserve_note"])}</p>'
    steps = ''.join(f'<li class="reveal"><span class="step-no">STEP {i+1}</span><strong>{h(a)}</strong><p>{h(b)}</p></li>' for i, (a, b) in enumerate(c["flow"]))
    return out + f'<ol class="flow">{steps}</ol>'


def photo(url, alt, cls="ph", pos=None, zoom=None, eager=False):
    st = []
    if pos: st.append(f"object-position:{pos}")
    if zoom: st.append(f"transform:scale({zoom})")
    style = f' style="{";".join(st)}"' if st else ''
    return (f'<img src="{h(url)}" alt="{h(alt)}" class="{cls}" referrerpolicy="no-referrer" decoding="async"'
            f'{"" if eager else " loading=\"lazy\""}{style} onerror="this.parentNode.classList.add(\'noimg\');this.remove()">')


def gallery_block(c):
    P = PHOTOS.get(c["slug"], {})
    items = list(P.get("gallery", []))
    figs = ''.join(f'<figure class="gal reveal">{photo(u, cap)}<figcaption>{h(cap)}</figcaption></figure>' for u, cap in items)
    need = max(0, 3 - len(items))
    used = [cap for _, cap in items] + (["外観"] if P.get("hero") and "外観" in P["hero"][1] else [])
    phs = [x for x in PLACEHOLDERS if not any(x in u for u in used)][:need]
    figs += ''.join(f'<figure class="gal ph-box reveal"><div><span>{h(x)}の写真</span><small>ご提供いただき掲載</small></div><figcaption>{h(x)}</figcaption></figure>' for x in phs)
    note = ("写真：現行の公式サイトに掲載されている写真を参照表示しています（提案用。実際の掲載には医院の許可が必要です）。" if items or P.get("hero")
            else "現行サイトに院内の写真がないため、撮影・ご提供いただいた写真を入れる枠を用意しています。")
    return f'<div class="gallery">{figs}</div><p class="small photo-note">{note}</p>'


def doctors_block(c):
    out = ''
    for d in c["doctors"]:
        career = ''.join(f'<li><span>{h(y)}</span>{h(t)}</li>' for y, t in d["career"])
        quals = ''.join(f'<li>{h(q)}</li>' for q in d["quals"])
        msg_cls = ' tbd' if d["msg"].startswith("［") else ''
        en = f'<span class="en">{h(d["en"])}</span>' if d.get("en") else ''
        url = PHOTOS.get(c["slug"], {}).get("doctors", {}).get(d["name"])
        doc_ph = (f'<div class="doc-photo has">{photo(url, d["role"] + " " + d["name"])}<span>{h(d["name"][0])}</span><small>写真</small></div>' if url
                  else f'<div class="doc-photo" aria-hidden="true"><span>{h(d["name"][0])}</span><small>写真をご提供いただき掲載</small></div>')
        out += f'''<article class="doctor reveal">
{doc_ph}
<div class="doc-body"><p class="doc-role">{h(d["role"])}</p><h3 class="doc-name">{h(d["name"])}{en}</h3>
<p class="doc-msg{msg_cls}">{h(d["msg"])}</p>
{"<div class='doc-cols'>" if career or quals else ""}
{f"<div><h4>経歴</h4><ul class='career'>{career}</ul></div>" if career else ""}
{f"<div><h4>資格・所属</h4><ul class='quals'>{quals}</ul></div>" if quals else ""}
{"</div>" if career or quals else ""}</div></article>'''
    return out


def symptom_block(c):
    tabs = ''.join(f'<button role="tab" id="tab-{k}" aria-controls="pn-{k}" aria-selected="{"true" if i==0 else "false"}" tabindex="{0 if i==0 else -1}">{icon(k,24)}<span>{h(n)}</span></button>'
                   for i, (k, n, *_ ) in enumerate(c["panels"]))
    pans = ''
    for i, (k, n, sym, dis, note) in enumerate(c["panels"]):
        pans += f'''<div role="tabpanel" id="pn-{k}" aria-labelledby="tab-{k}" {"" if i==0 else "hidden"} class="panel">
<div><h3>こんな症状はありませんか？</h3><ul class="chips">{"".join(f"<li>{h(s)}</li>" for s in sym)}</ul></div>
<div><h3>考えられる病気</h3><ul class="dlist">{"".join(f"<li>{h(d)}</li>" for d in dis)}</ul></div>
<div class="panel-note"><h3>当院では</h3><p>{h(note)}</p></div></div>'''
    safety = c.get("safety", SAFETY)
    sf = ''.join(f'<li>{h(s)}</li>' for s in safety)
    return f'''<div class="tabs" role="tablist" aria-label="症状の部位">{tabs}</div>{pans}
<aside class="safety"><strong>こんなときは急いで受診を</strong><ul>{sf}</ul></aside>'''


def jsonld(c):
    spec = []
    if c.get("schedule"):
        en = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
        for d, iv in c["schedule"].items():
            for a, b in iv:
                spec.append({"@type": "OpeningHoursSpecification", "dayOfWeek": en[d], "opens": a, "closes": b})
    data = {"@context": "https://schema.org", "@type": "MedicalClinic", "name": c["name"],
            "medicalSpecialty": "Otolaryngologic" if not c.get("not_ent") else ("Optometric" if c.get("specialty") == "眼科" else "PrimaryCare"),
            "telephone": c["tel"], "url": c["url"],
            "address": {"@type": "PostalAddress", "streetAddress": c["address"], "addressRegion": "徳島県", "addressCountry": "JP",
                        **({"postalCode": c["postal"]} if c.get("postal") else {})}}
    if spec:
        data["openingHoursSpecification"] = spec
    return json.dumps(data, ensure_ascii=False)


# ---------------------------------------------------------------- page
CSS = r"""
*,*::before,*::after{box-sizing:border-box}
html{scroll-behavior:smooth;-webkit-text-size-adjust:100%;font-size:var(--fs,16px)}
@media (prefers-reduced-motion:reduce){html{scroll-behavior:auto}*{animation:none!important;transition:none!important}}
body{margin:0;font-family:'Noto Sans JP',system-ui,-apple-system,'Hiragino Sans',sans-serif;color:var(--ink);background:var(--bg);line-height:1.85;letter-spacing:.03em;font-feature-settings:"palt" 1}
img,svg{max-width:100%}
a{color:var(--primary)}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
.skip{position:absolute;left:-999px;top:0;background:var(--primary);color:#fff;padding:.5rem 1rem;z-index:100}.skip:focus{left:0}
:focus-visible{outline:3px solid var(--accent);outline-offset:2px;border-radius:4px}
.wrap{width:min(1120px,100% - 2.5rem);margin-inline:auto}
h1,h2,h3,.head{font-family:var(--head),'Noto Sans JP',sans-serif;font-weight:700;line-height:1.45;letter-spacing:.06em}
.small{font-size:.875rem;color:color-mix(in srgb,var(--ink) 70%,transparent)}
.tbd{background:repeating-linear-gradient(-45deg,#fff7d6,#fff7d6 6px,#fff2bf 6px,#fff2bf 12px);border-radius:4px;padding:.1em .4em;color:#6b5200}
/* top bar + header */
.topbar{background:var(--dark);color:#fff;font-size:.8rem}
.topbar .wrap{display:flex;gap:1rem;justify-content:space-between;align-items:center;padding:.35rem 0;flex-wrap:wrap}
.topbar a{color:#fff;text-decoration:none}
.fs-toggle{display:flex;gap:.25rem;align-items:center}
.fs-toggle button{background:transparent;color:#fff;border:1px solid rgba(255,255,255,.5);border-radius:4px;padding:0 .5rem;font:inherit;cursor:pointer;line-height:1.6}
.fs-toggle button[aria-pressed=true]{background:#fff;color:var(--dark)}
header.site{position:sticky;top:0;z-index:50;background:color-mix(in srgb,var(--bg) 92%,transparent);backdrop-filter:blur(10px);border-bottom:1px solid color-mix(in srgb,var(--primary) 12%,transparent)}
header.site .wrap{display:flex;align-items:center;gap:1.25rem;min-height:72px}
.brand{display:flex;align-items:center;gap:.65rem;text-decoration:none;color:var(--ink);margin-right:auto}
.mark{flex:none}.mark svg{width:42px;height:42px;display:block}
.brand-t{display:flex;flex-direction:column;line-height:1.3}
.brand-t small{white-space:nowrap;font-size:.7rem;color:color-mix(in srgb,var(--ink) 60%,transparent);letter-spacing:.08em}
.brand-t strong{font-family:var(--head);font-size:1.12rem;letter-spacing:.08em;white-space:nowrap}
nav.gnav ul{display:flex;gap:1rem;list-style:none;margin:0;padding:0;white-space:nowrap}
nav.gnav a{text-decoration:none;color:var(--ink);font-size:.88rem;padding:.4rem 0;border-bottom:2px solid transparent}
nav.gnav a:hover{border-color:var(--accent)}
.hcta{display:flex;gap:.5rem}
.btn{white-space:nowrap;display:inline-flex;align-items:center;justify-content:center;gap:.45rem;padding:.7rem 1.2rem;border-radius:var(--r);font-weight:700;text-decoration:none;font-size:.95rem;line-height:1.3;border:2px solid var(--primary);transition:transform .2s,box-shadow .2s,background .2s}
.btn:hover{transform:translateY(-2px);box-shadow:0 8px 20px -8px color-mix(in srgb,var(--primary) 60%,transparent)}
.btn-p{background:var(--primary);color:#fff}
.btn-o{background:transparent;color:var(--primary)}
.btn-a{background:var(--accent);border-color:var(--accent);color:var(--dark)}
.btn small{display:block;font-weight:400;font-size:.7rem;opacity:.85}
.menu-btn{display:none;background:none;border:0;padding:.5rem;cursor:pointer;color:var(--ink)}
@media (max-width:1240px){nav.gnav{display:none;position:absolute;left:0;right:0;top:100%;background:var(--bg);border-bottom:1px solid #ddd;padding:1rem 1.25rem}
 nav.gnav.open{display:block} nav.gnav ul{flex-direction:column;gap:.2rem} .menu-btn{display:block}}
@media (max-width:820px){.hcta .btn-o{display:none}}
@media (max-width:640px){.hcta{display:none}}
/* hero */
.hero{position:relative;overflow:hidden}
.hero h1{font-size:clamp(1.8rem,4.2vw,2.85rem);margin:.4rem 0 1rem;letter-spacing:.04em}
.hero h1 span{display:block}
.hero .lead{max-width:36em;font-size:1.02rem}
.eyebrow{font-family:var(--latin);letter-spacing:.2em;text-transform:uppercase;font-size:.8rem;color:var(--primary);display:inline-flex;align-items:center;gap:.6rem}
.eyebrow::before{content:"";width:28px;height:1px;background:currentColor}
.badges{display:flex;flex-wrap:wrap;gap:.5rem;list-style:none;padding:0;margin:1.4rem 0}
.badges li{background:#fff;border:1px solid color-mix(in srgb,var(--primary) 20%,transparent);border-radius:999px;padding:.3rem .9rem;font-size:.85rem;font-weight:500}
.hero-cta{display:flex;flex-wrap:wrap;gap:.75rem;margin-top:.5rem}
.hero-split{background:linear-gradient(160deg,var(--soft),var(--bg) 70%);padding:clamp(2.5rem,6vw,5rem) 0}
.hero-split .wrap{display:grid;grid-template-columns:1.25fr .75fr;gap:2.5rem;align-items:center}
.hero-split .art{width:100%;max-width:420px;margin-inline:auto;display:block;animation:float 7s ease-in-out infinite}
@keyframes float{50%{transform:translateY(-10px)}}
.hero-center{background:var(--soft);padding:clamp(3rem,7vw,6rem) 0 clamp(5rem,10vw,8rem);text-align:center}
.hero-center .art-wide{position:absolute;inset:auto 0 0 0;width:100%;height:100%;pointer-events:none}
.hero-center .wrap{position:relative}
.hero-center .lead{margin-inline:auto}.hero-center .badges,.hero-center .hero-cta{justify-content:center}
.hero-center .eyebrow::after{content:"";width:28px;height:1px;background:currentColor}
.hero-band{background:var(--dark);color:#fff;padding:clamp(3rem,7vw,6rem) 0}
.hero-band .pattern{position:absolute;inset:0;width:100%;height:100%;color:var(--accent);opacity:.18}
.hero-band .wrap{position:relative;display:grid;grid-template-columns:1.3fr .7fr;gap:2.5rem;align-items:center}
.hero-band .eyebrow{color:var(--accent)}
.hero-band .badges li{background:rgba(255,255,255,.08);border-color:rgba(255,255,255,.25);color:#fff}
.hero-band .btn-o{color:#fff;border-color:#fff}
.hero-band .btn-p{background:var(--accent);border-color:var(--accent);color:var(--dark)}
@media (max-width:860px){.hero-split .wrap,.hero-band .wrap{grid-template-columns:1fr}.hero-split .art{max-width:150px;order:-1;margin:0}}
@media (max-width:560px){.hero h1{font-size:clamp(1.3rem,5.5vw,1.9rem);letter-spacing:.02em}.hero-split .wrap{gap:1rem}.topbar .wrap>span:first-child{display:none}.topbar .wrap{justify-content:flex-end}.hero-split{padding-top:1.5rem}}
/* status card */
.status{background:#fff;color:var(--ink);border-radius:calc(var(--r) * 1.6);padding:1.25rem 1.4rem;box-shadow:0 20px 50px -25px color-mix(in srgb,var(--dark) 55%,transparent);border:1px solid color-mix(in srgb,var(--primary) 10%,transparent);text-align:left}
.status .st-h{display:flex;justify-content:space-between;align-items:center;font-size:.8rem;color:color-mix(in srgb,var(--ink) 60%,transparent)}
.status .st-main{display:flex;align-items:center;gap:.6rem;font-size:1.25rem;font-weight:700;margin:.4rem 0 .1rem;font-family:var(--head)}
.dot{width:12px;height:12px;border-radius:50%;background:#aaa;flex:none}
.dot.open{background:#22a06b;box-shadow:0 0 0 0 rgba(34,160,107,.5);animation:pulse 2s infinite}
@keyframes pulse{70%{box-shadow:0 0 0 10px rgba(34,160,107,0)}100%{box-shadow:0 0 0 0 rgba(34,160,107,0)}}
.status .st-sub{font-size:.88rem;margin:0}
.status .st-week{display:grid;grid-template-columns:repeat(7,1fr);gap:4px;margin-top:.9rem}
.status .st-week span{font-size:.75rem;text-align:center;border-radius:6px;padding:.25rem 0;background:var(--soft)}
.status .st-week span.closed{opacity:.4;text-decoration:line-through}
.status .st-week span.today{background:var(--primary);color:#fff;font-weight:700}
.hero-center .status{max-width:520px;margin:2rem auto 0}
.hero-split .status{margin-top:1.8rem;max-width:460px}
/* sections */
section.sec{padding:clamp(3.5rem,8vw,6.5rem) 0}
section.alt{background:var(--soft)}
.sec-h{margin-bottom:2.2rem}
.sec-h .en{font-family:var(--latin);color:var(--accent);letter-spacing:.25em;text-transform:uppercase;font-size:.85rem;display:block;filter:saturate(1.3) brightness(.85)}
.sec-h h2{font-size:clamp(1.5rem,3vw,2.1rem);margin:.2rem 0 0}
.sec-h p{margin:.8rem 0 0;max-width:42em}
/* news */
.news{list-style:none;margin:0;padding:0;border-top:1px solid #e5e5e5}
.news li{display:grid;grid-template-columns:8.5rem 1fr;gap:1rem;padding:1rem .25rem;border-bottom:1px solid #e5e5e5}
.news time,.news .nd{font-family:var(--latin);color:var(--primary);font-weight:500}
@media (max-width:560px){.news li{grid-template-columns:1fr;gap:0}}
.news-wrap{display:grid;grid-template-columns:240px 1fr;gap:2rem}
@media (max-width:860px){.news-wrap{grid-template-columns:1fr}}
/* tabs */
.tabs{display:flex;flex-wrap:wrap;gap:.5rem;margin-bottom:1rem}
.tabs button{display:flex;align-items:center;gap:.45rem;font:inherit;font-weight:700;padding:.65rem 1.1rem;border-radius:999px;border:1.5px solid color-mix(in srgb,var(--primary) 30%,transparent);background:#fff;color:var(--primary);cursor:pointer}
.tabs button[aria-selected=true]{background:var(--primary);color:#fff;border-color:var(--primary)}
.panel{display:grid;grid-template-columns:1.1fr 1fr 1fr;gap:1.5rem;background:#fff;border-radius:calc(var(--r)*1.6);padding:1.8rem;border:1px solid color-mix(in srgb,var(--primary) 12%,transparent)}
.panel[hidden]{display:none}
.panel h3{font-size:1rem;margin:0 0 .7rem;color:var(--primary)}
.chips{display:flex;flex-wrap:wrap;gap:.4rem;list-style:none;padding:0;margin:0}
.chips li{background:var(--soft);border-radius:8px;padding:.3rem .7rem;font-size:.9rem}
.chips li::before{content:"✓ ";color:var(--primary);font-weight:700}
.dlist{margin:0;padding-left:1.1rem}
.panel-note{background:var(--soft);border-radius:var(--r);padding:1rem 1.2rem}
.panel-note p{margin:0}
@media (max-width:860px){.panel{grid-template-columns:1fr}}
.safety{margin-top:1.2rem;border-left:4px solid #d1483b;background:#fff6f4;padding:1rem 1.2rem;border-radius:0 var(--r) var(--r) 0;font-size:.92rem}
.safety ul{margin:.3rem 0 0;padding-left:1.2rem}
/* features */
.features{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:1.25rem;counter-reset:f}
.feature{background:#fff;border-radius:calc(var(--r)*1.6);padding:1.8rem 1.5rem;position:relative;border:1px solid color-mix(in srgb,var(--primary) 10%,transparent);counter-increment:f}
.feature::before{content:"0" counter(f);font-family:var(--latin);font-size:2.4rem;color:var(--accent);line-height:1;display:block;margin-bottom:.8rem;filter:saturate(1.2) brightness(.9)}
.feature h3{font-size:1.12rem;margin:0 0 .5rem}
.feature p{margin:0;font-size:.95rem}
.stats{display:grid;grid-template-columns:repeat(3,1fr);gap:1rem;margin-bottom:2rem;text-align:center}
.stats div{border-top:2px solid var(--accent);padding-top:1rem}
.stats b{display:block;font-family:var(--latin);font-size:clamp(2rem,5vw,3.2rem);color:var(--primary);line-height:1.1;font-weight:500}
/* hours */
.table-wrap{overflow-x:auto;border-radius:calc(var(--r)*1.4);background:#fff;border:1px solid color-mix(in srgb,var(--primary) 15%,transparent)}
table{border-collapse:collapse;width:100%;min-width:520px}
.hours th,.hours td,.rtable th,.rtable td{padding:.9rem .5rem;text-align:center;border-bottom:1px solid #eee}
.hours thead th,.rtable thead th{background:var(--primary);color:#fff;font-weight:500;font-size:.9rem}
.hours tbody th{text-align:left;padding-left:1.2rem;white-space:nowrap}
.t-label{display:block;font-size:.8rem;color:var(--primary)}.t-time{font-weight:700;font-family:var(--latin);font-size:1.05rem}
.hours td.on span{color:var(--primary);font-size:1.1rem}
.hours td.off span{color:#bbb}
.hours .today{background:color-mix(in srgb,var(--accent) 22%,#fff)}
.hours thead th.today{background:var(--accent);color:var(--dark);font-weight:700}
.notes{padding-left:1.2rem;margin:1rem 0 0;font-size:.92rem}
.hours-grid{display:grid;grid-template-columns:1.5fr 1fr;gap:2rem;align-items:start}
@media (max-width:860px){.hours-grid{grid-template-columns:1fr}}
.callbox{background:var(--dark);color:#fff;border-radius:calc(var(--r)*1.6);padding:1.8rem}
.callbox .tel{font-family:var(--latin);font-size:2rem;color:#fff;text-decoration:none;display:block;letter-spacing:.05em}
.callbox .btn{width:100%;margin-top:.6rem}
.callbox .btn-o{color:#fff;border-color:#fff}
/* reserve + flow */
.rcards{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:1rem;margin-bottom:1rem}
.rcard{background:#fff;border-radius:calc(var(--r)*1.6);padding:1.4rem;text-align:center;border:1px solid color-mix(in srgb,var(--primary) 15%,transparent)}
.rcard p{margin:0}.rc-t{font-weight:700}.rc-b{font-family:var(--head);font-size:1.6rem;color:var(--primary);margin:.2rem 0!important}.rc-s{font-size:.85rem}
.rtable{margin-bottom:.5rem}
.flow{list-style:none;padding:0;margin:2rem 0 0;display:grid;grid-template-columns:repeat(4,1fr);gap:1rem}
.flow li{background:#fff;border-radius:calc(var(--r)*1.4);padding:1.3rem;position:relative;border:1px solid color-mix(in srgb,var(--primary) 10%,transparent)}
.flow li:not(:last-child)::after{content:"";position:absolute;right:-.85rem;top:50%;border:.45rem solid transparent;border-left-color:var(--accent);transform:translateY(-50%)}
.flow p{margin:.3rem 0 0;font-size:.9rem}
.step-no{font-family:var(--latin);font-size:.75rem;letter-spacing:.15em;color:var(--accent);display:block;filter:brightness(.85)}
@media (max-width:860px){.flow{grid-template-columns:1fr 1fr}.flow li::after{display:none}}
@media (max-width:520px){.flow{grid-template-columns:1fr}}
/* doctor */
.doctor{display:grid;grid-template-columns:240px 1fr;gap:2rem;background:#fff;border-radius:calc(var(--r)*1.8);padding:2rem;margin-bottom:1.5rem;border:1px solid color-mix(in srgb,var(--primary) 10%,transparent)}
.doc-photo{aspect-ratio:4/5;border-radius:calc(var(--r)*1.4);background:linear-gradient(150deg,var(--soft),color-mix(in srgb,var(--accent) 35%,var(--soft)));display:flex;flex-direction:column;align-items:center;justify-content:center;color:var(--primary)}
.doc-photo span{font-family:var(--head);font-size:4rem;line-height:1;opacity:.6}.doc-photo small{font-size:.75rem;opacity:.6}
.doc-role{margin:0;color:var(--primary);font-weight:700;font-size:.9rem}
.doc-name{font-size:1.7rem;margin:.1rem 0 .8rem}
.doc-name .en{display:block;font-family:var(--latin);font-size:.9rem;font-weight:400;letter-spacing:.15em;color:color-mix(in srgb,var(--ink) 55%,transparent)}
.doc-msg{border-left:3px solid var(--accent);padding-left:1rem}
.doc-cols{display:grid;grid-template-columns:1fr 1fr;gap:1.5rem}
.doc-cols h4{margin:.5rem 0;font-size:.9rem;color:var(--primary)}
.career,.quals{list-style:none;padding:0;margin:0;font-size:.9rem}
.career li{display:grid;grid-template-columns:5.5rem 1fr;gap:.5rem;padding:.3rem 0;border-bottom:1px dashed #e3e3e3}
.career span{font-family:var(--latin);color:var(--primary)}
.quals li{padding:.3rem 0 .3rem 1.2rem;position:relative;border-bottom:1px dashed #e3e3e3}
.quals li::before{content:"";position:absolute;left:0;top:.85em;width:.55rem;height:.55rem;border-radius:50%;background:var(--accent)}
@media (max-width:760px){.doctor{grid-template-columns:1fr}.doc-photo{max-width:200px}.doc-cols{grid-template-columns:1fr}}

/* photos */
.hero-photo{position:relative;margin:0;justify-self:center;width:100%;max-width:520px}
.hp-frame{overflow:hidden;border-radius:calc(var(--r)*2);box-shadow:0 24px 60px -24px color-mix(in srgb,var(--dark) 55%,transparent);background:var(--soft)}
.hp-frame img{display:block;width:100%;aspect-ratio:4/3;object-fit:cover}
.hp-frame.noimg{aspect-ratio:4/3}
.hero-photo::before{content:"";position:absolute;inset:14px -14px -14px 14px;border-radius:calc(var(--r)*2);background:var(--accent);opacity:.35;z-index:-1}
.hero-photo{isolation:isolate;overflow:visible}
.hero-photo figcaption{position:absolute;left:12px;bottom:12px;background:rgba(255,255,255,.9);color:var(--ink);font-size:.72rem;padding:.2rem .6rem;border-radius:99px}
.hero-photo .art{position:absolute;width:120px!important;max-width:none!important;right:-28px;top:-40px;animation:float 7s ease-in-out infinite}
.hero-photo img,.gal img,.doc-photo img{overflow:hidden}
.hero-photo:has(img){}.hero-photo.noimg{aspect-ratio:4/3;background:var(--soft);border-radius:calc(var(--r)*2)}
.hero-bg{position:absolute;inset:0}.hero-bg img{width:100%;height:100%;object-fit:cover}
.hero-bg::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,var(--dark) 0%,color-mix(in srgb,var(--dark) 92%,transparent) 38%,color-mix(in srgb,var(--dark) 45%,transparent) 75%,color-mix(in srgb,var(--dark) 25%,transparent))}
.hero-band:has(.hero-bg) .pattern{opacity:.1}
@media (max-width:860px){.hero-bg::after{background:color-mix(in srgb,var(--dark) 82%,transparent)}}
.sub-h{font-family:var(--head);font-size:1.3rem;margin:3.5rem 0 1.2rem;display:flex;align-items:center;gap:.8rem}
.sub-h::after{content:"";flex:1;height:1px;background:color-mix(in srgb,var(--primary) 25%,transparent)}
.gallery{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:1rem}
.gal{margin:0;background:#fff;border-radius:calc(var(--r)*1.4);overflow:hidden;box-shadow:0 6px 20px -12px rgba(0,0,0,.25)}
.gal img{display:block;width:100%;aspect-ratio:4/3;object-fit:cover;transition:transform .5s}
.gal:hover img{transform:scale(1.04)}
.gal figcaption{padding:.6rem .9rem;font-size:.88rem;font-weight:500;border-top:3px solid var(--accent)}
.ph-box div,.gal.noimg::before{aspect-ratio:4/3;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.2rem;color:var(--primary);
 background:repeating-linear-gradient(135deg,var(--soft) 0 14px,color-mix(in srgb,var(--accent) 14%,var(--soft)) 14px 28px)}
.ph-box span{font-family:var(--head);font-size:1.05rem}.ph-box small{font-size:.75rem;opacity:.7}
.gal.noimg::before{content:"写真を読み込めませんでした"}
.photo-note{margin-top:.8rem;opacity:.7}
.doc-photo.has{position:relative;overflow:hidden;padding:0}.doc-photo.has:not(.noimg) span,.doc-photo.has:not(.noimg) small{display:none}
.doc-photo.has img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 25%}
@media (max-width:860px){.has-photo .hero-photo{order:-1;max-width:100%}.hero-photo .art{width:80px!important;right:-6px;top:-24px}.hero-photo::before{inset:10px -8px -10px 10px}}
@media (max-width:560px){.gallery{grid-template-columns:1fr 1fr;gap:.6rem}.gal figcaption{font-size:.78rem;padding:.45rem .6rem}}
/* equipment */
.equip{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:1rem}
.equip div{background:#fff;border-radius:calc(var(--r)*1.4);padding:1.3rem;border-top:3px solid var(--primary)}
.equip h3{font-size:1rem;margin:0 0 .3rem}.equip p{margin:0;font-size:.9rem}
.surgery{display:flex;flex-wrap:wrap;gap:.6rem;list-style:none;padding:0;margin:1.5rem 0 0}
.surgery li{border:1px solid var(--accent);padding:.5rem 1rem;border-radius:var(--r);font-family:var(--head)}
/* faq */
.faq details{background:#fff;border-radius:var(--r);margin-bottom:.7rem;border:1px solid color-mix(in srgb,var(--primary) 12%,transparent)}
.faq summary{cursor:pointer;padding:1.1rem 3rem 1.1rem 3.2rem;font-weight:700;position:relative;list-style:none}
.faq summary::-webkit-details-marker{display:none}
.faq summary::before{content:"Q";position:absolute;left:1.1rem;font-family:var(--latin);color:var(--primary);font-size:1.2rem;top:.95rem}
.faq summary::after{content:"+";position:absolute;right:1.2rem;font-size:1.4rem;color:var(--primary);transition:transform .2s;top:.8rem}
.faq details[open] summary::after{transform:rotate(45deg)}
.faq details p{margin:0;padding:0 1.5rem 1.2rem 3.2rem;position:relative}
.faq details p::before{content:"A";position:absolute;left:1.1rem;font-family:var(--latin);color:var(--accent);font-size:1.2rem;filter:brightness(.85)}
/* access */
.access{display:grid;grid-template-columns:1fr 1.2fr;gap:2rem}
.access dl{margin:0}.access dt{font-weight:700;color:var(--primary);margin-top:1rem}.access dd{margin:0}
.access ul{padding-left:1.2rem;margin:.3rem 0}
.map{border-radius:calc(var(--r)*1.6);overflow:hidden;min-height:340px;border:1px solid #e3e3e3;background:var(--soft)}
.map iframe{width:100%;height:100%;min-height:340px;border:0;display:block}
@media (max-width:860px){.access{grid-template-columns:1fr}}
/* footer */
footer.site{background:var(--dark);color:#fff;padding:3rem 0 6rem;font-size:.9rem}
footer.site .wrap{display:grid;grid-template-columns:1.2fr 1fr;gap:2rem}
footer.site a{color:#fff}
footer.site .fnav{display:flex;flex-wrap:wrap;gap:.4rem 1.2rem;list-style:none;padding:0;margin:0}
footer .copy{grid-column:1/-1;opacity:.6;font-size:.8rem;border-top:1px solid rgba(255,255,255,.15);padding-top:1rem}
/* mobile bar */
.mbar{position:fixed;left:0;right:0;bottom:0;z-index:60;display:none;grid-template-columns:repeat(var(--mcols,3),1fr);background:#fff;border-top:1px solid #ddd;box-shadow:0 -6px 20px -10px rgba(0,0,0,.25);padding-bottom:env(safe-area-inset-bottom)}
.mbar a{display:flex;flex-direction:column;align-items:center;justify-content:center;padding:.5rem 0;text-decoration:none;font-size:.75rem;font-weight:700;color:var(--primary)}
.mbar a.p{background:var(--primary);color:#fff}
.mbar svg{width:22px;height:22px}
@media (max-width:640px){.mbar{display:grid}}
/* reveal */
.reveal{opacity:0;transform:translateY(16px);transition:opacity .7s ease,transform .7s ease}
.reveal.in{opacity:1;transform:none}
.no-js .reveal{opacity:1;transform:none}
.mockflag{background:#222;color:#fff;font-size:.75rem;text-align:center;padding:.3rem}
.mockflag a{color:#ffd76a}
"""

JS = r"""
document.documentElement.classList.remove('no-js');
const S = window.__SCHED__, HOLIDAY_OPEN = window.__HOLIDAY_OPEN__;
const DN=['月','火','水','木','金','土','日'];
function tokyoNow(){return new Date(new Date().toLocaleString('en-US',{timeZone:'Asia/Tokyo'}));}
function toMin(t){const [a,b]=t.split(':');return +a*60+ +b;}
(function status(){
  const now=tokyoNow(), d=(now.getDay()+6)%7, m=now.getHours()*60+now.getMinutes();
  document.querySelectorAll('[data-day="'+d+'"]').forEach(el=>el.classList.add('today'));
  const box=document.getElementById('status'); if(!box) return;
  const main=box.querySelector('.st-main span:last-child'), dot=box.querySelector('.dot'), sub=box.querySelector('.st-sub');
  box.querySelector('.st-date').textContent=(now.getMonth()+1)+'月'+now.getDate()+'日（'+DN[d]+'）';
  const wk=box.querySelector('.st-week'); wk.innerHTML=DN.map((n,i)=>'<span class="'+(i===d?'today ':'')+(!S||(S[i]||[]).length?'':'closed')+'">'+n+'</span>').join('');
  if(!S){return;}
  const today=S[d]||[];
  let cur=today.find(([a,b])=>m>=toMin(a)&&m<toMin(b));
  if(cur){dot.classList.add('open');main.textContent='ただいま診療中';sub.textContent='本日 '+cur[1]+' まで'+(HOLIDAY_OPEN?'':'（祝日は休診）');return;}
  let next=today.find(([a])=>m<toMin(a));
  if(next){main.textContent='本日 '+next[0]+' から診療';sub.textContent=today.map(x=>x.join('–')).join(' ／ ');return;}
  for(let i=1;i<=7;i++){const k=(d+i)%7;if((S[k]||[]).length){main.textContent=today.length?'本日の診療は終了しました':'本日は休診日です';
    sub.textContent='次の診療：'+(i===1?'明日':DN[k]+'曜')+' '+S[k][0][0]+' から'+(HOLIDAY_OPEN?'':'（祝日を除く）');return;}}
})();
// tabs
document.querySelectorAll('[role=tablist]').forEach(list=>{
  const tabs=[...list.querySelectorAll('[role=tab]')];
  function sel(t){tabs.forEach(x=>{const on=x===t;x.setAttribute('aria-selected',on);x.tabIndex=on?0:-1;document.getElementById(x.getAttribute('aria-controls')).hidden=!on;});t.focus();}
  tabs.forEach((t,i)=>{t.addEventListener('click',()=>sel(t));t.addEventListener('keydown',e=>{
    if(e.key==='ArrowRight')sel(tabs[(i+1)%tabs.length]);if(e.key==='ArrowLeft')sel(tabs[(i-1+tabs.length)%tabs.length]);});});
});
// menu
const mb=document.querySelector('.menu-btn'),nav=document.querySelector('.gnav');
mb&&mb.addEventListener('click',()=>{const o=nav.classList.toggle('open');mb.setAttribute('aria-expanded',o);});
nav&&nav.addEventListener('click',e=>{if(e.target.tagName==='A'){nav.classList.remove('open');mb.setAttribute('aria-expanded',false);}});
// font size
const fsb=document.querySelectorAll('.fs-toggle button');
function setFs(v){document.documentElement.style.setProperty('--fs',v);fsb.forEach(b=>b.setAttribute('aria-pressed',b.dataset.fs===v));try{localStorage.setItem('fs',v)}catch(e){}}
fsb.forEach(b=>b.addEventListener('click',()=>setFs(b.dataset.fs)));
try{const v=localStorage.getItem('fs');if(v)setFs(v)}catch(e){}
// reveal
const io='IntersectionObserver' in window?new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target);}}),{rootMargin:'0px 0px -8% 0px'}):null;
document.querySelectorAll('.reveal').forEach(el=>io?io.observe(el):el.classList.add('in'));
document.getElementById('year').textContent=new Date().getFullYear();
"""

TEL_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true" width="18" height="18"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/></svg>'
CAL_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true" width="18" height="18"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>'
MAP_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true" width="18" height="18"><path d="M12 22s7-6.5 7-12a7 7 0 0 0-14 0c0 5.5 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/></svg>'
CLOCK_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true" width="18" height="18"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>'


def telhref(t):
    return "tel:" + t.replace("-", "")


def render(c):
    t = c["theme"]
    head_font, head_q, latin, latin_q = FONTS[t["head"]]
    fam = "&family=".join(x for x in ["Noto+Sans+JP:wght@400;500;700", head_q, latin_q] if x)
    radius = {"round": "14px", "serif": "4px", "sans": "8px"}[t["head"]]
    web = c.get("web_reserve")
    hero_kind = t["hero"]
    art = motif_svg(t["motif"])

    nav_items = [("news", "お知らせ"), ("symptom", "症状から探す"), ("feature", "当院の特徴"), ("hours", "診療時間"),
                 ("reserve", "受診方法"), ("doctor", "医師紹介"), ("equip", "設備"), ("faq", "よくある質問"), ("access", "アクセス")]
    nav = ''.join(f'<li><a href="#{k}">{v}</a></li>' for k, v in nav_items)
    hnav = ''.join(f'<li><a href="#{k}">{v}</a></li>' for k, v in nav_items if k not in ("news", "reserve", "equip"))
    cta_head = (f'<a class="btn btn-o" href="{telhref(c["tel"])}">{TEL_ICON}{c["tel"]}</a>' +
                (f'<a class="btn btn-p" href="{h(web)}" target="_blank" rel="noopener">{CAL_ICON}WEB予約・受付</a>' if web
                 else f'<a class="btn btn-p" href="#hours">{CLOCK_ICON}診療時間</a>'))

    status = '''<div class="status reveal" id="status" aria-live="polite"><div class="st-h"><span class="st-date">本日</span><span>診療状況</span></div>
<p class="st-main"><span class="dot"></span><span>診療時間をご確認ください</span></p><p class="st-sub">''' + (
        "［要確認］診療時間・休診日を医院に確認のうえ表示" if not c.get("schedule") else "") + '</p><div class="st-week"></div></div>'

    catch = ''.join(f'<span>{h(x)}</span>' for x in c["catch"])
    badges = ''.join(f'<li>{h(b)}</li>' for b in c["badges"])
    hero_btns = (f'<a class="btn btn-p" href="{h(web)}" target="_blank" rel="noopener">{CAL_ICON}WEB予約・順番受付</a>' if web else '') + \
                f'<a class="btn btn-{"o" if web else "p"}" href="{telhref(c["tel"])}">{TEL_ICON}電話 {c["tel"]}</a>'
    if not web:
        hero_btns += f'<a class="btn btn-o" href="#access">{MAP_ICON}アクセス</a>'
    sub = f'<p class="eyebrow">{h(c.get("sub") or c["concept"])}</p>'
    inner = f'{sub}<h1>{catch}</h1><p class="lead">{h(c["lead"])}</p><ul class="badges">{badges}</ul><div class="hero-cta">{hero_btns}</div>'
    P = PHOTOS.get(c["slug"], {})
    hp = P.get("hero")
    if hp and hero_kind in ("split", "center"):
        badge = art if 'art-wide' not in art else ''
        fig = (f'<figure class="hero-photo"><div class="hp-frame">{photo(hp[0], hp[1], pos=P.get("pos"), zoom=P.get("zoom"), eager=True)}</div>'
               f'<figcaption>{h(hp[1])}</figcaption>{badge}</figure>')
        hero = f'<section class="hero hero-split has-photo"><div class="wrap"><div>{inner}{status}</div>{fig}</div></section>'
    elif hp:
        bg = f'<div class="hero-bg">{photo(hp[0], "", pos=P.get("pos"), eager=True)}</div>'
        hero = f'<section class="hero hero-band">{bg}{art}<div class="wrap"><div>{inner}</div>{status}</div></section>'
    elif hero_kind == "split":
        hero = f'<section class="hero hero-split"><div class="wrap"><div>{inner}{status}</div>{art}</div></section>'
    elif hero_kind == "center":
        hero = f'<section class="hero hero-center">{art}<div class="wrap"><div>{inner}</div>{status}</div></section>'
    else:
        hero = f'<section class="hero hero-band">{art}<div class="wrap"><div>{inner}</div>{status}</div></section>'

    news = ''.join(f'<li><span class="nd">{h(d)}</span><span>{h(t_)}</span></li>' for d, t_ in c["news"])
    stats = ''
    if c.get("stats"):
        stats = '<div class="stats">' + ''.join(f'<div class="reveal"><b>{h(a)}</b><span>{h(b)}</span></div>' for a, b in c["stats"]) + '</div>'
    feats = ''.join(f'<article class="feature reveal"><h3>{h(a)}</h3><p>{h(b)}</p></article>' for a, b in c["features"])
    equip = ''.join(f'<div class="reveal"><h3>{h(a)}</h3><p>{h(b)}</p></div>' for a, b in c["equipment"])
    surgery = ''
    if c.get("surgery"):
        surgery = '<h3 class="head" style="margin-top:2.5rem">対応している主な手術</h3><ul class="surgery">' + ''.join(f'<li>{h(s)}</li>' for s in c["surgery"]) + '</ul>'
    faq = ''.join(f'<details><summary>{h(q)}</summary><p>{h(a)}</p></details>' for q, a in c["faq"])
    acc = ''.join(f'<li>{h(a)}</li>' for a in c["access"])
    mapq = urllib.parse.quote(c["address"] + " " + c["short"])
    tel2 = ''
    if c.get("tel2"):
        tel2 = f'<dt>{h(c["tel2"][0])}</dt><dd><a href="{telhref(c["tel2"][1])}">{h(c["tel2"][1])}</a></dd>'
    callbox_extra = (f'<a class="btn btn-a" href="{h(web)}" target="_blank" rel="noopener">{CAL_ICON}WEB予約・順番受付</a>' if web else '')
    if c.get("tel2"):
        callbox_extra += f'<a class="btn btn-o" href="{telhref(c["tel2"][1])}">{h(c["tel2"][0])} {h(c["tel2"][1])}</a>'
    if c.get("line"):
        callbox_extra += f'<a class="btn btn-o" href="{h(c["line"])}" target="_blank" rel="noopener">LINE公式アカウント</a>'
    if c.get("instagram"):
        callbox_extra += f'<a class="btn btn-o" href="{h(c["instagram"])}" target="_blank" rel="noopener">Instagram</a>'

    mcols = 3
    mbar = f'<a href="{telhref(c["tel"])}">{TEL_ICON}電話</a>'
    mbar += (f'<a class="p" href="{h(web)}" target="_blank" rel="noopener">{CAL_ICON}WEB予約</a>' if web else f'<a class="p" href="#hours">{CLOCK_ICON}診療時間</a>')
    mbar += f'<a href="#access">{MAP_ICON}アクセス</a>'

    import re
    city = re.match(r'徳島県(.+?郡.+?町|.+?[市町村])', c["address"]).group(1)
    kind = c.get("specialty") or ("耳鼻咽喉科" if not c.get("not_ent") else "内科・小児科・歯科")
    title = f'{c["name"]}｜{city}の{kind}'
    desc = c["lead"]
    postal = f'〒{c["postal"]} ' if c.get("postal") else ''
    sched_js = json.dumps({str(k): v for k, v in c["schedule"].items()} if c.get("schedule") else None)
    corp = f'<small>{h(c.get("corp") or c.get("sub") or c["kana"])}</small>'

    return f'''<!DOCTYPE html>
<html lang="ja" class="no-js">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{h(title)}</title>
<meta name="description" content="{h(desc)}">
<meta property="og:title" content="{h(c["name"])}">
<meta property="og:description" content="{h(desc)}">
<meta property="og:type" content="website">
<meta name="theme-color" content="{t["primary"]}">
<meta name="robots" content="noindex">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family={fam}&display=swap" rel="stylesheet">
<script type="application/ld+json">{jsonld(c)}</script>
<style>:root{{--primary:{t["primary"]};--dark:{t["dark"]};--accent:{t["accent"]};--soft:{t["soft"]};--bg:{t["bg"]};--ink:{t["ink"]};--head:{head_font};--latin:{latin};--r:{radius}}}{CSS}</style>
</head>
<body>
<a class="skip" href="#main">本文へスキップ</a>
<div class="mockflag">これは「HP改善練習4」のリニューアル提案モックです（医院公式サイトではありません）。現行サイト：<a href="{h(c["url"])}" target="_blank" rel="noopener">{h(c["url"])}</a></div>
<div class="topbar"><div class="wrap"><span>{h(postal + c["address"])}</span>
<div class="fs-toggle" role="group" aria-label="文字サイズ"><span>文字サイズ</span><button type="button" data-fs="16px" aria-pressed="true">標準</button><button type="button" data-fs="18.5px" aria-pressed="false">大</button></div></div></div>
<header class="site"><div class="wrap">
<a class="brand" href="#top">{logo_mark(c)}<span class="brand-t">{corp}<strong>{h(c["short"])}</strong></span></a>
<nav class="gnav" id="gnav" aria-label="メインメニュー"><ul>{hnav}</ul></nav>
<div class="hcta">{cta_head}</div>
<button class="menu-btn" aria-controls="gnav" aria-expanded="false" aria-label="メニュー"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button>
</div></header>
<main id="main">
<div id="top"></div>
{hero}

<section class="sec" id="news"><div class="wrap news-wrap">
<div class="sec-h"><span class="en">News</span><h2>お知らせ</h2></div>
<ul class="news">{news}</ul></div></section>

<section class="sec alt" id="symptom"><div class="wrap">
<div class="sec-h"><span class="en">Symptoms</span><h2>症状から探す</h2><p>気になる部位を選ぶと、よくある症状と考えられる病気、当院でできることがわかります。</p></div>
{symptom_block(c)}</div></section>

<section class="sec" id="feature"><div class="wrap">
<div class="sec-h"><span class="en">Features</span><h2>当院の特徴</h2></div>
{stats}<div class="features">{feats}</div>
<h3 class="sub-h reveal">院内のご紹介</h3>{gallery_block(c)}</div></section>

<section class="sec alt" id="hours"><div class="wrap">
<div class="sec-h"><span class="en">Hours</span><h2>診療時間</h2></div>
<div class="hours-grid"><div>{hours_table(c)}</div>
<aside class="callbox reveal"><p style="margin:0;opacity:.8">お電話でのお問い合わせ</p><a class="tel" href="{telhref(c["tel"])}">{h(c["tel"])}</a>
{f'<p class="small" style="color:#fff;opacity:.75;margin:.2rem 0 0">FAX {h(c["fax"])}</p>' if c.get("fax") else ""}{callbox_extra}</aside></div></div></section>

<section class="sec" id="reserve"><div class="wrap">
<div class="sec-h"><span class="en">Visit</span><h2>受診方法・受診の流れ</h2></div>
{reserve_block(c)}</div></section>

<section class="sec alt" id="doctor"><div class="wrap">
<div class="sec-h"><span class="en">Doctor</span><h2>医師紹介</h2></div>
{doctors_block(c)}</div></section>

<section class="sec" id="equip"><div class="wrap">
<div class="sec-h"><span class="en">Equipment</span><h2>設備・検査</h2></div>
<div class="equip">{equip}</div>{surgery}</div></section>

<section class="sec alt" id="faq"><div class="wrap faq">
<div class="sec-h"><span class="en">Q&amp;A</span><h2>よくあるご質問</h2></div>
{faq}</div></section>

<section class="sec" id="access"><div class="wrap">
<div class="sec-h"><span class="en">Access</span><h2>アクセス</h2></div>
<div class="access"><dl>
<dt>{h(c["name"])}</dt><dd>{h(postal + c["address"])}</dd>
<dt>電話</dt><dd><a href="{telhref(c["tel"])}">{h(c["tel"])}</a>{f" ／ FAX {h(c['fax'])}" if c.get("fax") else ""}</dd>{tel2}
<dt>交通・駐車場</dt><dd><ul>{acc}</ul></dd></dl>
<div class="map"><iframe title="{h(c["name"])}の地図" loading="lazy" src="https://www.google.com/maps?q={mapq}&amp;output=embed"></iframe></div></div>
</div></section>
</main>
<footer class="site"><div class="wrap">
<div><p class="head" style="font-size:1.2rem;margin:0">{h(c["name"])}</p><p style="margin:.3rem 0 0">{h(postal + c["address"])}<br>TEL <a href="{telhref(c["tel"])}">{h(c["tel"])}</a></p></div>
<ul class="fnav">{nav}</ul>
<p class="copy">© <span id="year">2026</span> {h(c["name"])}</p></div></footer>
<nav class="mbar" aria-label="クイックメニュー" style="--mcols:{mcols}">{mbar}</nav>
<script>window.__SCHED__={sched_js};window.__HOLIDAY_OPEN__={json.dumps(bool(c.get("holiday_open")))};{JS}</script>
</body></html>'''


def gallery(clinics, scores):
    cards = ''
    for c in clinics:
        t = c["theme"]
        b, a = scores[c["slug"]]
        flag = f'<span class="flag">※{c.get("specialty") or "内科・歯科"}（耳鼻科ではありません）</span>' if c.get("not_ent") else ''
        cards += f'''<a class="card" href="sites/{c["slug"]}/index.html" style="--p:{t["primary"]};--a:{t["accent"]};--s:{t["soft"]}">
<div class="sw"><i style="background:{t["primary"]}"></i><i style="background:{t["dark"]}"></i><i style="background:{t["accent"]}"></i><i style="background:{t["soft"]}"></i></div>
<p class="nm">{h(c["name"])}</p>{flag}<p class="cc">「{h(c["concept"])}」</p><p class="tn">{h(c["theme_note"])}</p>
<div class="sc"><span>現行 <b>{b}</b></span><span class="ar">→</span><span>改善後(想定) <b>{a}</b></span><span class="mx">/ 45</span></div></a>'''
    return f'''<!DOCTYPE html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>HP改善練習4｜耳鼻科ほか 11院 リニューアル提案</title><meta name="robots" content="noindex">
<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400;700&family=Jost:wght@400;500&display=swap" rel="stylesheet">
<style>body{{margin:0;font-family:'Noto Sans JP',sans-serif;background:#f6f5f2;color:#222;line-height:1.8}}
.wrap{{width:min(1160px,100% - 2rem);margin:auto}} header{{padding:3.5rem 0 2rem}} h1{{font-size:clamp(1.6rem,4vw,2.4rem);margin:.2rem 0}}
.en{{font-family:Jost;letter-spacing:.25em;color:#888;font-size:.85rem}}
.grid{{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:1.2rem;padding-bottom:4rem}}
.card{{display:block;background:#fff;border-radius:16px;padding:1.4rem;text-decoration:none;color:inherit;border-top:6px solid var(--p);box-shadow:0 10px 30px -20px rgba(0,0,0,.4);transition:transform .2s}}
.card:hover{{transform:translateY(-4px)}} .sw{{display:flex;gap:4px}} .sw i{{width:28px;height:28px;border-radius:50%;border:1px solid #ddd}}
.nm{{font-weight:700;font-size:1.15rem;margin:.8rem 0 0}} .cc{{color:var(--p);font-weight:700;margin:.2rem 0}} .tn{{font-size:.85rem;color:#555;margin:.3rem 0 1rem}}
.sc{{display:flex;gap:.5rem;align-items:baseline;background:var(--s);border-radius:10px;padding:.5rem .8rem;font-size:.85rem}} .sc b{{font-family:Jost;font-size:1.4rem}} .ar{{color:var(--p)}} .mx{{color:#888}}
.flag{{display:inline-block;background:#fff3cd;color:#7a5a00;font-size:.75rem;padding:.1rem .5rem;border-radius:4px}}
.dl{{display:inline-block;margin-top:1rem;background:#222;color:#fff;padding:.6rem 1.2rem;border-radius:8px;text-decoration:none}}</style></head>
<body><div class="wrap"><header><span class="en">HP KAIZEN PRACTICE 04 — ENT CLINICS</span><h1>耳鼻科ほか 11院のホームページ リニューアル提案</h1>
<p>徳島県内の11サイトを分析し（評価は9項目×5点＝45点満点）、それぞれのリニューアル案を作りました。カードをクリックすると改善後のサイトが開きます。詳しい分析は同じフォルダのスプレッドシートをご覧ください。</p>
<a class="dl" href="耳鼻科HP分析_改善提案.xlsx">分析スプレッドシート（.xlsx）をダウンロード</a></header>
<div class="grid">{cards}</div></div></body></html>'''


if __name__ == "__main__":
    from scores import SCORES
    totals = {k: (sum(v["before"]), sum(v["after"])) for k, v in SCORES.items()}
    for c in CLINICS:
        d = os.path.join(ROOT, "sites", c["slug"])
        os.makedirs(d, exist_ok=True)
        with open(os.path.join(d, "index.html"), "w", encoding="utf-8") as f:
            f.write(render(c))
    with open(os.path.join(ROOT, "index.html"), "w", encoding="utf-8") as f:
        f.write(gallery(CLINICS, totals))
    print("built", len(CLINICS), "sites")
