# 품목 페이지(/q/{질문})용 공유 그림 public/og/{key}.png 를 만든다. 데이터와 상관없는 그림이라 품목을 더하거나 바꿀 때만 다시 돌린다.
# 쓰는 법: python3 scripts/make-og.py <글꼴 폴더>
#   글꼴 폴더에 IBM Plex Sans KR 굵기 400/700 TTF(plex400.ttf, plex700.ttf)를 둔다(Google Fonts, OFL). 글꼴은 커밋하지 않는다.
# 바탕은 public/og.png(냉장고 문과 쪽지 네 장)에서 왼쪽 글자만 지우고 품목 이름을 새로 쓴다.
import json, os, re, subprocess, sys
from PIL import Image, ImageDraw, ImageFont

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
fonts = sys.argv[1]
src = open(os.path.join(root, 'src/items.js'), encoding='utf-8').read()
items = re.findall(r"it\('\w+', '(\w+)', '([^']+)'", src)
bold = lambda n: ImageFont.truetype(os.path.join(fonts, 'plex700.ttf'), n)
reg = lambda n: ImageFont.truetype(os.path.join(fonts, 'plex400.ttf'), n)

base = Image.open(os.path.join(root, 'public/og.png')).convert('RGB')
W, H, L = base.size[0], base.size[1], 545
for y in range(H):  # 왼쪽은 x=540 세로줄 색으로 채워 글자를 지운다
    c = base.getpixel((540, y))
    for x in range(L): base.putpixel((x, y), c)

out = os.path.join(root, 'public/og'); os.makedirs(out, exist_ok=True)
for key, item in items:
    im = base.copy(); d = ImageDraw.Draw(im)
    size = 104
    while d.textlength(item, font=bold(size)) > 470: size -= 2
    d.text((64, 96), item, font=bold(size), fill='#FFE36B')
    d.text((64, 96 + size + 22), '둘 다 남긴 것만', font=bold(60), fill='white')
    d.text((64, 96 + size + 100), '장바구니로', font=bold(60), fill='white')
    y = 96 + size + 200
    for line in ['AI가 추천한 이유만 보고', '싫은 쪽지를 떼세요.', '브랜드는 다 고른 뒤에 보여요.']:
        d.text((64, y), line, font=reg(30), fill='white'); y += 46
    d.text((64, 548), 'AI 장보기 매칭 · 출처: GenRank.com', font=bold(24), fill='white')
    im.quantize(colors=128, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).save(os.path.join(out, f'{key}.png'), optimize=True)
print(len(items), 'png')
