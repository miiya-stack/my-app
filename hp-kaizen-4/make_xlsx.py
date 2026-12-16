# -*- coding: utf-8 -*-
"""HP改善練習4: 分析スプレッドシートを生成する。 python3 make_xlsx.py"""
import os
from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.formatting.rule import ColorScaleRule, CellIsRule
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.table import Table, TableStyleInfo
from openpyxl.chart import BarChart, Reference

from clinics import CLINICS
from scores import ANALYSIS, CRITERIA, CRITERIA_NOTE, SCORES, TECH

ROOT = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(ROOT, "耳鼻科HP分析_改善提案.xlsx")
F = "Arial"
NAVY = "1F3A5F"
thin = Side(style="thin", color="D0D5DD")
BORDER = Border(left=thin, right=thin, top=thin, bottom=thin)
WRAP = Alignment(wrap_text=True, vertical="top")
CENTER = Alignment(horizontal="center", vertical="center", wrap_text=True)


def font(**kw):
    return Font(name=F, **kw)


def header(ws, row, values, fill=NAVY):
    for i, v in enumerate(values, 1):
        c = ws.cell(row=row, column=i, value=v)
        c.font = font(bold=True, color="FFFFFF")
        c.fill = PatternFill("solid", fgColor=fill)
        c.alignment = CENTER
        c.border = BORDER


def title(ws, text, sub=None):
    ws["A1"] = text
    ws["A1"].font = font(bold=True, size=15, color=NAVY)
    if sub:
        ws["A2"] = sub
        ws["A2"].font = font(size=10, color="667085")


def body(ws, r1, r2, c1, c2):
    for row in ws.iter_rows(min_row=r1, max_row=r2, min_col=c1, max_col=c2):
        for c in row:
            if c.font.name != F:
                c.font = font()
            c.border = BORDER
            if c.alignment.horizontal is None:
                c.alignment = WRAP


def widths(ws, ws_widths):
    for i, w in enumerate(ws_widths, 1):
        ws.column_dimensions[get_column_letter(i)].width = w


def kind(c):
    return c.get("specialty") or ("内科・歯科" if c.get("not_ent") else "耳鼻咽喉科")


def hours_text(c):
    rows = []
    for label, t, marks in c["hours_rows"]:
        days = "".join(d for d, m in zip("月火水木金土日", marks) if m in "●▲")
        rows.append(f"{label} {t}（{days}）")
    return "\n".join(rows)


def closed_text(c):
    for n in c["hours_notes"]:
        if n.startswith("休診日"):
            return n.replace("休診日：", "")
    return "［現行サイトに記載なし］" if c.get("hours_tbd") else "―"


RESERVE = {
    "shizuku": ("なし", "予約不要・来院順"), "kawabuchi": ("なし", "予約不要・来院順（電話問い合わせ）"),
    "takahashi": ("なし", "来院順（インターネット予約は停止中）"), "nate": ("あり", "時間帯予約(30日先)／当日順番(朝7時〜)／直接来院"),
    "ogushi": ("あり", "当日順番予約：Web／予約専用ダイヤル／直接来院"), "shono": ("あり", "WEB当日順番受付＋舌下・CPAPは時間帯予約"),
    "tachibana": ("あり", "オンライン受付（電話予約不可）"), "bunkanomori": ("なし", "内科は予約不要（番号札）／歯科は電話予約制"),
    "kashima": ("あり", "WEB予約（paa）"), "iwasaki": ("あり", "WEB当日順番受付＋LINE通知"), "fukumoto": ("あり", "WEB当日順番予約＋LINE通知（診察券番号が必要）"),
}
PARKING = {"shizuku": "無料8台", "kawabuchi": "18台", "takahashi": "28台", "nate": "無料11台", "ogushi": "6台＋提携駐車場(2時間無料)",
           "shono": "20台", "tachibana": "18台＋障害者用1台", "bunkanomori": "無料駐車場あり", "kashima": "あり（台数記載なし）",
           "iwasaki": "記載なし", "fukumoto": "記載なし"}
MOTIF = {"drop": "水滴・波紋", "sakura": "波＋桜の花びら", "dual": "2色の円（診療科の色分け）", "seigaiha": "青海波（和柄）", "lines": "斜めの細線（木目・上質感）",
         "leaf": "若葉", "citrus": "柑橘（橘）の輪切り", "forest": "森の木々", "harbor": "波・船・朝日", "camellia": "椿の花", "iris": "虹彩のリング", "rounds": "やわらかな円（角丸写真に合わせて）", "dots": "ドット柄（現行の●）", "sky": "青空・雲・鳥（現行トップ写真）", "owl": "フクロウ（現行ロゴ）", "hills": "丘・雲・ハート（現行イラスト）", "heart": "2つのハート（現行ロゴ）", "bubbles": "まるいドット"}
HEADF = {"round": "Zen Maru Gothic（丸ゴシック）", "serif": "Shippori Mincho（明朝）", "sans": "Noto Sans JP（ゴシック）"}
HERO = {"split": "左右分割（文章＋イラスト）", "center": "中央揃え（下部に装飾）", "band": "濃色の全面帯（パターン背景）"}

wb = Workbook()

# ============================================================ 1. 総合サマリー
ws = wb.active
ws.title = "総合サマリー"
title(ws, "HP改善練習4　耳鼻科ホームページ分析・改善提案", "調査日：2026年12月15日／対象：ご指定の11サイト（重複URLは1件に集約）／評価：9項目×5点＝45点満点")
n = len(CLINICS)
ws["A4"] = "主要指標"
ws["A4"].font = font(bold=True, size=12, color=NAVY)
kpis = [
    ("分析サイト数", f"=COUNTA('評価スコア'!B5:B{4+n})", "0"),
    ("うち耳鼻咽喉科（併設含む）", f"=COUNTIF('基本情報'!C5:C{4+n},\"*耳鼻咽喉科*\")", "0"),
    ("現行サイト 平均点（45点満点）", f"=AVERAGE('評価スコア'!L5:L{4+n})", "0.0"),
    ("改善後 平均点（想定）", f"=AVERAGE('評価スコア'!W5:W{4+n})", "0.0"),
    ("平均の改善幅", "=B8-B7", "+0.0;-0.0;0.0"),
    ("WEB予約・順番受付があるサイト", f"=COUNTIF('基本情報'!H5:H{4+n},\"あり\")", "0"),
    ("H1見出しが正しく設定されていないサイト", f"=COUNTA('技術診断'!C5:C{4+n})-COUNTIF('技術診断'!C5:C{4+n},\"あり（1つ）\")", "0"),
    ("電話番号がタップで発信できないサイト", f"=COUNTIF('技術診断'!I5:I{4+n},\"なし\")", "0"),
    ("OGP（SNS共有用画像設定）がないサイト", f"=COUNTIF('技術診断'!F5:F{4+n},\"なし\")", "0"),
]
for i, (k, f_, fmt) in enumerate(kpis, 5):
    ws.cell(row=i, column=1, value=k).font = font()
    c = ws.cell(row=i, column=2, value=f_)
    c.font = font(bold=True, size=12, color=NAVY)
    c.number_format = fmt
    c.alignment = Alignment(horizontal="center")
    for col in (1, 2):
        ws.cell(row=i, column=col).border = BORDER

r = 5 + len(kpis) + 1
ws.cell(row=r, column=1, value="ランキング（現行サイトの評価順）").font = font(bold=True, size=12, color=NAVY)
r += 1
header(ws, r, ["順位", "医院名", "診療科", "現行（45点）", "改善後（想定）", "改善幅"])
order = sorted(CLINICS, key=lambda c: -sum(SCORES[c["slug"]]["before"]))
for i, c in enumerate(order):
    rr = r + 1 + i
    srow = 5 + [x["slug"] for x in CLINICS].index(c["slug"])
    ws.cell(row=rr, column=1, value=f"='評価スコア'!M{srow}")
    ws.cell(row=rr, column=2, value=c["name"])
    ws.cell(row=rr, column=3, value=kind(c))
    ws.cell(row=rr, column=4, value=f"='評価スコア'!L{srow}")
    ws.cell(row=rr, column=5, value=f"='評価スコア'!W{srow}")
    ws.cell(row=rr, column=6, value=f"=E{rr}-D{rr}")
    ws.cell(row=rr, column=6).number_format = "+0;-0;0"
    for col in (1, 4, 5, 6):
        ws.cell(row=rr, column=col).alignment = Alignment(horizontal="center")
    for col in (1, 4):
        ws.cell(row=rr, column=col).font = font(color="008000")
rank_first, rank_last = r + 1, r + n
body(ws, r + 1, rank_last, 1, 6)
for rr in range(rank_first, rank_last + 1):
    for col in (1, 4, 5):
        ws.cell(row=rr, column=col).font = font(color="008000")
    for col in (1, 3, 4, 5, 6):
        ws.cell(row=rr, column=col).alignment = CENTER
ws.conditional_formatting.add(f"D{rank_first}:D{rank_last}", ColorScaleRule(start_type="num", start_value=10, start_color="F8D7DA", mid_type="num", mid_value=27, mid_color="FFF3CD", end_type="num", end_value=45, end_color="D1E7DD"))

chart = BarChart()
chart.type = "bar"
chart.style = 10
chart.title = "現行 vs 改善後（想定）の合計点"
chart.y_axis.title = "点（45点満点）"
chart.y_axis.scaling.min = 0
chart.y_axis.scaling.max = 45
data = Reference(ws, min_col=4, max_col=5, min_row=r, max_row=rank_last)
cats = Reference(ws, min_col=2, min_row=rank_first, max_row=rank_last)
chart.add_data(data, titles_from_data=True)
chart.set_categories(cats)
chart.height = 11
chart.width = 18
chart.roundedCorners = False
chart.legend.position = "b"
chart.legend.overlay = False
chart.x_axis.delete = False
chart.y_axis.delete = False
chart.x_axis.scaling.orientation = "maxMin"
ws.add_chart(chart, "H4")

r = rank_last + 2
ws.cell(row=r, column=1, value="分析から見えたこと（総合所見）").font = font(bold=True, size=12, color=NAVY)
findings = [
    ("対象の確認", "ご指定の11サイトのうち、bunkanomori.com は「文化の森内科（内科・小児科・心療内科・精神科＋歯科）」、fukumotoganka.jp は「福本眼科」で、耳鼻科ではありませんでした。同じ基準で分析し、改善案も作成しています。nate-jibika.com は4回指定されていたため1件として扱いました。"),
    ("① 見出し構造（SEO）の不備が多い", "H1が無い・空・複数あるサイトが多数。検索エンジンや読み上げソフトにページの主題が伝わりません。デザインを変えずに直せる、最も効果の高い修正です。"),
    ("② スマホで電話できない・押しにくい", "電話番号がタップで発信できないサイトがあります（しずく・名手・立花）。患者の多くはスマホから見ているため、画面下に常に「電話／WEB予約／アクセス」を固定表示する改善を全サイトに入れました。"),
    ("③ 古い情報・誤字・テンプレート残り", "Wixのダミー文（しずく）、「CRAP」（正しくはCPAP：庄野）、「祝際日」（文化の森）、平成25年時点のスタッフ数（かわぶち）、2022年で止まったお知らせ（立花）など。医療機関の信頼に直結するため、最優先で直すべき点です。"),
    ("④ 医師の顔・経歴が見えないサイトがある", "かわぶち・かしま・文化の森は院長の経歴や写真がありません。「どんな先生か」は受診を決める大きな理由なので、プロフィール欄を用意しました（内容は医院への確認が必要）。"),
    ("⑤ 予約ルールが分かりにくい", "WEB予約・順番受付があるサイトは多いものの、受付時間が診療時間と異なる、方法が3種類ある（大櫛）などで分かりにくい傾向。改善案ではカードや比較表で1画面に整理しました。"),
    ("⑥ 同じ制作会社のテンプレート", "庄野といわさき、かわぶちとかしまは、それぞれ同じテンプレートで作られており見た目が似ています。改善案では各院の現行ロゴ・サイトで使われている色とシンボル（水滴・フクロウ・ハートなど）を抽出して配色とモチーフを決め、ブランドを保ったまま1院ずつ違う個性を出しました。"),
    ("⑦ 木曜休診が多い地域性", "多くの医院で木曜（または水曜）が休診・午後休診です。「今日は診てもらえるか」をすぐ知りたいニーズが強いため、全サイトに『本日の診療状況』の自動表示を入れました。"),
    ("改善案で全サイト共通に入れたもの", "本日の診療状況の自動表示／症状から探すタブ（急いで受診すべき症状の注意書き付き）／今日の曜日を強調した診療時間表／スマホ用の固定ボタン／文字サイズ切替（ご高齢の方向け）／よくある質問／構造化データ（Googleに診療時間を伝える）／正しい見出し構造"),
]
for i, (k, v) in enumerate(findings, r + 1):
    ws.cell(row=i, column=1, value=k).font = font(bold=True)
    ws.merge_cells(start_row=i, start_column=2, end_row=i, end_column=6)
    ws.cell(row=i, column=2, value=v).alignment = WRAP
    ws.cell(row=i, column=2).font = font()
    ws.cell(row=i, column=1).alignment = WRAP
    ws.cell(row=i, column=1).border = BORDER
    ws.row_dimensions[i].height = 70
widths(ws, [44, 40, 18, 13, 14, 10])
ws.freeze_panes = "A4"

# ============================================================ 2. 基本情報
ws = wb.create_sheet("基本情報")
title(ws, "基本情報（各サイトから収集）", "※［］内は現行サイトに記載がない・確認が必要な項目")
cols = ["No", "医院名", "診療科", "URL", "住所", "電話", "診療時間", "WEB予約", "予約・受付方法", "休診日", "駐車場", "院長・医師", "主な特徴（現行サイトより）"]
header(ws, 4, cols)
for i, c in enumerate(CLINICS, 1):
    rr = 4 + i
    docs = "、".join(f'{d["role"]} {d["name"]}' for d in c["doctors"])
    vals = [i, c["name"], kind(c), c["url"], (f'〒{c["postal"]} ' if c.get("postal") else "") + c["address"], c["tel"],
            hours_text(c), RESERVE[c["slug"]][0], RESERVE[c["slug"]][1], closed_text(c), PARKING[c["slug"]], docs,
            " ／ ".join(b for b in c["badges"])]
    for j, v in enumerate(vals, 1):
        ws.cell(row=rr, column=j, value=v)
    ws.cell(row=rr, column=4).hyperlink = c["url"]
    ws.cell(row=rr, column=4).font = font(color="0563C1", underline="single")
    ws.row_dimensions[rr].height = 75
body(ws, 5, 4 + n, 1, len(cols))
for rr in range(5, 5 + n):
    ws.cell(row=rr, column=1).alignment = CENTER
    ws.cell(row=rr, column=8).alignment = CENTER
    if "耳鼻咽喉科" not in ws.cell(row=rr, column=3).value:
        ws.cell(row=rr, column=3).fill = PatternFill("solid", fgColor="FFF3CD")
widths(ws, [5, 26, 12, 30, 30, 14, 30, 9, 32, 22, 18, 30, 44])
ws.freeze_panes = "C5"

# ============================================================ 3. 評価スコア
ws = wb.create_sheet("評価スコア")
title(ws, "評価スコア（各5点満点・合計45点）", "左：現行サイト（2026/12/15 調査）　右：改善案サイトの想定評価。青字は評価値（手入力）、黒字は計算式です。")
ws.cell(row=3, column=3, value="現行サイト").font = font(bold=True, color=NAVY)
ws.cell(row=3, column=14, value="改善後（想定）").font = font(bold=True, color="0F6B4F")
cols = ["No", "医院名"] + CRITERIA + ["合計", "順位"] + CRITERIA + ["合計", "改善幅"]
header(ws, 4, cols)
for j in range(14, 25):
    ws.cell(row=4, column=j).fill = PatternFill("solid", fgColor="0F6B4F")
for i, c in enumerate(CLINICS, 1):
    rr = 4 + i
    ws.cell(row=rr, column=1, value=i)
    ws.cell(row=rr, column=2, value=c["name"] + ("（※" + kind(c) + "）" if c.get("not_ent") else ""))
    for j, v in enumerate(SCORES[c["slug"]]["before"]):
        ws.cell(row=rr, column=3 + j, value=v).font = font(color="0000FF")
    ws.cell(row=rr, column=12, value=f"=SUM(C{rr}:K{rr})")
    ws.cell(row=rr, column=13, value=f"=RANK(L{rr},$L$5:$L${4+n},0)")
    for j, v in enumerate(SCORES[c["slug"]]["after"]):
        ws.cell(row=rr, column=14 + j, value=v).font = font(color="0000FF")
    ws.cell(row=rr, column=23, value=f"=SUM(N{rr}:V{rr})")
    ws.cell(row=rr, column=24, value=f"=W{rr}-L{rr}")
    ws.cell(row=rr, column=24).number_format = "+0;-0;0"
avg = 5 + n
ws.cell(row=avg, column=2, value="平均")
for j in list(range(3, 13)) + list(range(14, 25)):
    L = get_column_letter(j)
    ws.cell(row=avg, column=j, value=f"=AVERAGE({L}5:{L}{4+n})").number_format = "0.0"
ws.cell(row=avg, column=13, value="")
ws.cell(row=avg, column=24).number_format = "+0.0;-0.0;0.0"
body(ws, 5, avg, 1, 24)
for rr in range(5, avg + 1):
    for j in range(1, 25):
        if j != 2:
            ws.cell(row=rr, column=j).alignment = CENTER
    for j in range(3, 12):
        ws.cell(row=rr, column=j).font = font(color="0000FF") if rr < avg else font(bold=True)
    for j in range(14, 23):
        ws.cell(row=rr, column=j).font = font(color="0000FF") if rr < avg else font(bold=True)
for j in (12, 23, 24):
    for rr in range(5, avg + 1):
        ws.cell(row=rr, column=j).font = font(bold=True)
ws.cell(row=avg, column=2).font = font(bold=True)
for rr in range(5, avg + 1):
    ws.cell(row=rr, column=2).fill = PatternFill("solid", fgColor="F2F4F7") if rr == avg else PatternFill()
ws.conditional_formatting.add(f"C5:K{4+n}", ColorScaleRule(start_type="num", start_value=1, start_color="F8D7DA", mid_type="num", mid_value=3, mid_color="FFF3CD", end_type="num", end_value=5, end_color="D1E7DD"))
ws.conditional_formatting.add(f"N5:V{4+n}", ColorScaleRule(start_type="num", start_value=1, start_color="F8D7DA", mid_type="num", mid_value=3, mid_color="FFF3CD", end_type="num", end_value=5, end_color="D1E7DD"))
ws.conditional_formatting.add(f"L5:L{4+n}", ColorScaleRule(start_type="num", start_value=10, start_color="F8D7DA", mid_type="num", mid_value=27, mid_color="FFF3CD", end_type="num", end_value=45, end_color="D1E7DD"))
ws.row_dimensions[4].height = 48
widths(ws, [5, 34] + [9] * 9 + [8, 7] + [9] * 9 + [8, 8])
ws.freeze_panes = "C5"
note_r = avg + 2
ws.cell(row=note_r, column=2, value="評価基準").font = font(bold=True, color=NAVY)
for i, k in enumerate(CRITERIA, note_r + 1):
    ws.cell(row=i, column=2, value=k).font = font(bold=True)
    ws.merge_cells(start_row=i, start_column=3, end_row=i, end_column=12)
    ws.cell(row=i, column=3, value=CRITERIA_NOTE[k]).font = font()
ws.cell(row=note_r + len(CRITERIA) + 1, column=2, value="5＝非常に良い／4＝良い／3＝普通／2＝課題あり／1＝大きな課題あり。改善後は改善案サイトを同じ基準で評価した想定値で、医院への確認が必要な情報（経歴・診療時間など）が埋まっていない項目は減点しています。").font = font(size=9, color="667085")

# ============================================================ 4. 技術診断
ws = wb.create_sheet("技術診断")
title(ws, "技術診断（トップページHTMLの機械チェック）", "画像altは「altが無い枚数／画像総数」。電話リンク＝tel:リンクの有無")
cols = ["No", "医院名", "H1見出し", "CMS・構成", "description", "OGP", "構造化データ(JSON-LD)", "画像alt欠落", "電話リンク", "気になった点"]
header(ws, 4, cols)
for i, c in enumerate(CLINICS, 1):
    rr = 4 + i
    t = TECH[c["slug"]]
    vals = [i, c["name"], t[1], t[0], t[2], t[3], t[4], t[5], t[6], t[7]]
    for j, v in enumerate(vals, 1):
        ws.cell(row=rr, column=j, value=v)
body(ws, 5, 4 + n, 1, len(cols))
for rr in range(5, 5 + n):
    for j in (1, 5, 6, 7, 8, 9):
        ws.cell(row=rr, column=j).alignment = CENTER
red = PatternFill("solid", fgColor="F8D7DA")
for rng in (f"E5:G{4+n}", f"I5:I{4+n}"):
    ws.conditional_formatting.add(rng, CellIsRule(operator="equal", formula=['"なし"'], fill=red))
widths(ws, [5, 28, 18, 26, 12, 8, 14, 11, 10, 52])
ws.freeze_panes = "C5"

# ============================================================ 5. 課題と改善案
ws = wb.create_sheet("課題と改善案")
title(ws, "医院別：強み・課題・改善案", "「すぐ直すべき3点」はデザイン変更をしなくても今のサイトで直せる優先修正です")
cols = ["No", "医院名", "現行サイトの強み", "主な課題", "改善案で行ったこと", "すぐ直すべき3点"]
header(ws, 4, cols)
for i, c in enumerate(CLINICS, 1):
    rr = 4 + i
    a = ANALYSIS[c["slug"]]
    for j, v in enumerate([i, c["name"], a["strengths"], a["issues"], a["improvements"], a["quick"]], 1):
        ws.cell(row=rr, column=j, value=v)
    ws.row_dimensions[rr].height = 150
body(ws, 5, 4 + n, 1, len(cols))
for rr in range(5, 5 + n):
    ws.cell(row=rr, column=1).alignment = CENTER
    ws.cell(row=rr, column=6).fill = PatternFill("solid", fgColor="FFF8E1")
widths(ws, [5, 22, 44, 56, 48, 34])
ws.freeze_panes = "C5"

# ============================================================ 6. 改善サイト一覧
ws = wb.create_sheet("改善サイト一覧")
title(ws, "リニューアル案サイト一覧（デザインコンセプト）", "ファイルはリポジトリの hp-kaizen-4/sites/<フォルダ名>/index.html。ブラウザで開けば表示できます（一覧ページ：hp-kaizen-4/index.html）")
cols = ["No", "医院名", "フォルダ", "コンセプト", "キャッチコピー", "配色の根拠（現行サイトから抽出）", "メイン色", "濃色", "アクセント色", "見出しフォント", "ファーストビュー", "モチーフ"]
header(ws, 4, cols)
for i, c in enumerate(CLINICS, 1):
    rr = 4 + i
    t = c["theme"]
    vals = [i, c["name"], f"sites/{c['slug']}/index.html", c["concept"], "".join(c["catch"]), c["theme_note"],
            t["primary"], t["dark"], t["accent"], HEADF[t["head"]], HERO[t["hero"]], MOTIF[t["motif"]]]
    for j, v in enumerate(vals, 1):
        ws.cell(row=rr, column=j, value=v)
    ws.row_dimensions[rr].height = 60
body(ws, 5, 4 + n, 1, len(cols))
for i, c in enumerate(CLINICS, 1):
    rr = 4 + i
    for j, key in ((7, "primary"), (8, "dark"), (9, "accent")):
        hexv = c["theme"][key].lstrip("#").upper()
        cell = ws.cell(row=rr, column=j)
        cell.fill = PatternFill("solid", fgColor=hexv)
        r_, g_, b_ = (int(hexv[k:k + 2], 16) for k in (0, 2, 4))
        cell.font = font(bold=True, color="FFFFFF" if (r_ * 299 + g_ * 587 + b_ * 114) / 1000 < 150 else "1A1A1A")
        cell.alignment = CENTER
    ws.cell(row=rr, column=1).alignment = CENTER
r = 6 + n
ws.cell(row=r, column=2, value="全サイト共通で追加した機能").font = font(bold=True, color=NAVY)
common = [
    ("本日の診療状況", "日本時間で「ただいま診療中／○時から診療／本日は休診」を自動表示。今週の休診曜日も一目でわかる。"),
    ("症状から探す", "部位（みみ・はな・のど・めまい等）を選ぶと症状・考えられる病気・当院でできることを表示。緊急受診が必要な症状の注意書き付き。"),
    ("今日を強調した診療時間表", "今日の曜日の列を色で強調。土曜午後など例外は▲と注記で明示。"),
    ("スマホ固定ボタン", "画面下に「電話／WEB予約（または診療時間）／アクセス」を常時表示。"),
    ("文字サイズ切替", "ご高齢の方向けに「標準／大」をワンタップで切替（設定は記憶）。"),
    ("受診の流れ・予約方法の整理", "予約方法をカードや比較表で1画面に整理し、4ステップの受診の流れを表示。"),
    ("SEO・アクセシビリティ", "H1/H2の正しい見出し構造、description・OGP、構造化データ（MedicalClinic＋診療時間）、本文へスキップリンク、キーボード操作対応のタブ。"),
    ("確認が必要な情報の明示", "現行サイトに無く医院確認が必要な情報は、黄色の斜線で［要確認］と表示（公開前に差し替え）。"),
    ("実際の写真（外観・院内・医師）", "現行公式サイトの写真を参照表示（コピーはしない）。写真がない場所はブランド色の「写真枠」を用意。実際の掲載には医院の許可が必要。"),
]
for i, (k, v) in enumerate(common, r + 1):
    ws.cell(row=i, column=2, value=k).font = font(bold=True)
    ws.merge_cells(start_row=i, start_column=3, end_row=i, end_column=6)
    ws.cell(row=i, column=3, value=v).font = font()
    ws.cell(row=i, column=3).alignment = WRAP
    ws.row_dimensions[i].height = 32
widths(ws, [5, 26, 28, 26, 34, 48, 11, 11, 11, 24, 24, 20])
ws.freeze_panes = "C5"

for s in wb.worksheets:
    s.sheet_view.showGridLines = False
    s.sheet_properties.pageSetUpPr = None
wb.save(OUT)
print("saved", OUT)
