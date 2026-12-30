import pathlib
from PIL import Image
w=Image.new("RGB",(9*240,5*269))
for i in range(45):
    im=Image.open(f"/tmp/t/{i+1}.png").convert("RGB").resize((240,269),Image.LANCZOS); w.paste(im,((i%9)*240,(i//9)*269))
w.save(str(pathlib.Path(__file__).parent.parent/"src/thumbs.webp"),quality=74,method=6); w.save("/tmp/a.png")
