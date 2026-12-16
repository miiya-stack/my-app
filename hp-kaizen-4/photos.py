"""各院の現行公式サイトに掲載されている写真（提案モック用に参照表示。ファイルはコピーしない）。
hero: ファーストビュー / gallery: 院内紹介 / doctors: 医師名→写真 / pos: object-position の調整"""
PHOTOS = {
 "shizuku": dict(),
 "kawabuchi": dict(
   hero=("https://kawabuchi-ent.net/images/clinic-images/image02.jpg", "かわぶち耳鼻咽喉科 外観"),
   gallery=[("https://kawabuchi-ent.net/images/clinic-images/image04.jpg", "待合室"),
            ("https://kawabuchi-ent.net/images/clinic-images/image03.jpg", "受付"),
            ("https://kawabuchi-ent.net/images/clinic-images/image05.jpg", "キッズルーム")]),
 "takahashi": dict(
   hero=("https://takahashiclinic7722.com/images/footer/img-building.png", "高橋クリニック 外観"),
   gallery=[("https://takahashiclinic7722.com/images/toppage/img-open.png", "受付")],
   doctors={"髙橋 久弥": "https://takahashiclinic7722.com/images/doctor/img-drmail.png",
            "髙橋 美香": "https://takahashiclinic7722.com/images/doctor/img-drfemail.png"}),
 "nate": dict(
   hero=("https://nate-jibika.com/wp-content/uploads/2025/09/%E5%90%8D%E7%A7%B0%E6%9C%AA%E8%A8%AD%E5%AE%9A-1600-x-900-px-1536x864.jpg", "名手耳鼻咽喉科 外観"), zoom=1.7,
   gallery=[("https://nate-jibika.com/wp-content/uploads/2025/09/IMG_0342-768x1024.jpg", "待合室（横一列のソファ）"),
            ("https://nate-jibika.com/wp-content/uploads/2025/09/IMG_0339-768x1024.jpg", "コーンビームCT"),
            ("https://nate-jibika.com/wp-content/uploads/2025/09/IMG_0343-768x1024.jpg", "内視鏡システム"),
            ("https://nate-jibika.com/wp-content/uploads/2025/09/IMG_0345-768x1024.jpg", "眼振検査")],
   doctors={"金村 亮": "https://nate-jibika.com/wp-content/uploads/2025/07/IMG_9977-982x1024.jpg"}),
 "ogushi": dict(
   hero=("https://ogushi-jibika.com/wp-content/themes/stagegroup/assets/images/surgery_img01.jpg", "手術の様子"),
   gallery=[("https://ogushi-jibika.com/wp-content/themes/stagegroup/assets/images/clinic/sec01_img01.jpg", "外観（JR徳島駅から徒歩3分）"),
            ("https://ogushi-jibika.com/wp-content/themes/stagegroup/assets/images/feature_img02.jpg", "手術室"),
            ("https://ogushi-jibika.com/wp-content/themes/stagegroup/assets/images/feature_img03.jpg", "歴史に積み重ねられた診療技術"),
            ("https://ogushi-jibika.com/wp-content/themes/stagegroup/assets/images/mv2-bg.jpg", "日帰りから入院まで対応する手術")]),
 "shono": dict(
   hero=("https://shono-ent-clinic.com/wp-content/themes/shono/assets/img/pages/about/h_img06.webp?1750050405", "庄野耳鼻咽喉科 外観"),
   gallery=[("https://shono-ent-clinic.com/wp-content/themes/shono/assets/img/pages/about/h_img01.webp?1750050409", "エントランス"),
            ("https://shono-ent-clinic.com/wp-content/themes/shono/assets/img/pages/about/h_img02.webp?1750050408", "受付"),
            ("https://shono-ent-clinic.com/wp-content/themes/shono/assets/img/pages/about/h_img03.webp?1750050407", "待合室"),
            ("https://shono-ent-clinic.com/wp-content/themes/shono/assets/img/pages/about/h_img04.webp?1750050407", "キッズコーナー")],
   doctors={"庄野 仁志": "https://shono-ent-clinic.com/wp-content/themes/shono/assets/img/pages/about/img02.webp?1753326202",
            "庄野 勉": "https://shono-ent-clinic.com/wp-content/themes/shono/assets/img/pages/about/img03.webp?1753326201"}),
 "tachibana": dict(
   hero=("https://static.wixstatic.com/media/925a26_5cba671f2c35438faedc54841422192b~mv2.jpg", "立花耳鼻咽喉科医院 外観")),
 "bunkanomori": dict(
   hero=("https://bunkanomori.com/img/top_img.jpg", "文化の森内科 外観"), pos="100% 50%"),
 "kashima": dict(
   hero=("https://kashima-ent.net/assets/img/image1.jpg", "かしま耳鼻咽喉科クリニック 外観"),
   gallery=[("https://kashima-ent.net/assets/img/clinic_img002.jpg", "受付・待合室"),
            ("https://kashima-ent.net/assets/img/clinic_img001.jpg", "待合室"),
            ("https://kashima-ent.net/assets/img/clinic_img004.jpg", "看板（県道沿い）")]),
 "iwasaki": dict(
   hero=("https://iwasaki-jibika.com/wp-content/themes/iwasaki-jibika/assets/img/top/top_kv_img01_pc.webp?1763436803", "いわさき耳鼻咽喉科 外観"),
   gallery=[("https://iwasaki-jibika.com/wp-content/themes/iwasaki-jibika/assets/img/pages/about/s_img01.webp?1765526434", "待合室"),
            ("https://iwasaki-jibika.com/wp-content/themes/iwasaki-jibika/assets/img/pages/about/s_img03.webp?1765526433", "キッズコーナー"),
            ("https://iwasaki-jibika.com/wp-content/themes/iwasaki-jibika/assets/img/pages/about/e_img01.webp?1765526431", "電子スコープ"),
            ("https://iwasaki-jibika.com/wp-content/themes/iwasaki-jibika/assets/img/pages/about/e_img02.webp?1765526431", "聴力検査")],
   doctors={"岩﨑 英隆": "https://iwasaki-jibika.com/wp-content/themes/iwasaki-jibika/assets/img/pages/about/img01.webp?1763096113"}),
 "fukumoto": dict(
   hero=("https://fukumotoganka.jp/ganka/wp-content/uploads/cache/2019/12/1/975761125.jpg", "福本眼科 受付"),
   gallery=[("https://fukumotoganka.jp/ganka/wp-content/uploads/cache/2019/12/1/975761125.jpg", "受付"),
            ("https://fukumotoganka.jp/ganka/wp-content/uploads/cache/2019/12/8/3107214153.jpg", "リカバリー室（日帰り手術後）")]),
}
# 写真がない枠に表示するプレースホルダー
PLACEHOLDERS = ["外観", "待合室", "診察室", "検査機器"]
