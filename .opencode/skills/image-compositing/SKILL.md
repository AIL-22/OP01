---
name: image-compositing
description: وصفات Python (Pillow/OpenCV/numpy) لتحويل صورة فنيًا دون نماذج توليد - أقنعة، تدرج لوني، توهج، أشعة ضوء، جسيمات، حبيبات، وطباعة يابانية/لاتينية.
---

# Image compositing with Python only

استخدم float32 في نطاق 0..1 للعمل، وحوّل إلى uint8 عند الحفظ. اعمل على طبقات RGBA منفصلة ثم ادمجها.

## 1) التجهيز
```python
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops
import numpy as np, cv2
src = Image.open("assets/input/source.jpg").convert("RGB")
W, H = src.size
S = 3  # عامل التكبير
big = src.resize((W*S, H*S), Image.LANCZOS).filter(ImageFilter.UnsharpMask(2, 60, 3))
```

## 2) فصل الشخصية
```python
# الخيار أ: rembg (إن كان مثبتًا)
from rembg import remove
mask = remove(big, only_mask=True)            # L
# الخيار ب: GrabCut بمستطيل حول الشخصية (يمين الصورة)
img = cv2.cvtColor(np.array(big), cv2.COLOR_RGB2BGR)
m = np.zeros(img.shape[:2], np.uint8)
rect = (int(big.width*0.62), int(big.height*0.05), int(big.width*0.37), int(big.height*0.93))
bg = np.zeros((1,65)); fg = np.zeros((1,65))
cv2.grabCut(img, m, rect, bg, fg, 5, cv2.GC_INIT_WITH_RECT)
mask = Image.fromarray(np.where((m==1)|(m==3),255,0).astype(np.uint8))
mask = mask.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(1.2))  # تنعيم الحواف
```
تحقق بصريًا (احفظ المعاينة) وأصلح الثقوب بـ morphological close.

## 3) مزج الطبقات (blend modes)
```python
def screen(a,b): return 1-(1-a)*(1-b)
def overlay(a,b): return np.where(a<0.5, 2*a*b, 1-2*(1-a)*(1-b))
def soft_light(a,b): return (1-2*b)*a*a + 2*b*a
```

## 4) تدرج لوني سينمائي (split toning)
```python
lum = (0.299*x[...,0]+0.587*x[...,1]+0.114*x[...,2])[...,None]
shadow_tint = np.array([0.10,0.22,0.28]); high_tint = np.array([1.0,0.62,0.30])
x = x*(1-0.25) + 0.25*(shadow_tint*(1-lum) + high_tint*lum)
x = np.clip((x-0.5)*1.12+0.5,0,1)   # تباين
```

## 5) توهج (bloom) وأشعة ضوء
```python
def bloom(x, thr=0.75, radius=40, k=0.6):
    bright = np.clip(x-thr,0,1)
    g = cv2.GaussianBlur(bright,(0,0),radius)
    return np.clip(x+k*g,0,1)

def god_rays(shape, origin, n=90, length=1.2, strength=0.5):
    h,w = shape[:2]; yy,xx = np.mgrid[0:h,0:w].astype(np.float32)
    dx,dy = xx-origin[0], yy-origin[1]
    ang = np.arctan2(dy,dx); dist = np.hypot(dx,dy)/max(h,w)
    rays = (np.sin(ang*n)*0.5+0.5)**6
    fall = np.clip(1-dist/length,0,1)**1.5
    return (rays*fall*strength)[...,None]
```
أضف الأشعة بـ screen بلون دافئ (1.0,0.7,0.4) ثم غبّشها قليلًا.

## 6) إضاءة حافة (rim light)
```python
edge = cv2.GaussianBlur(np.array(mask).astype(np.float32)/255,(0,0),6)
rim = np.clip(np.array(mask).astype(np.float32)/255 - edge,0,1)  # حافة داخلية
# اقصر الحافة على الجهة المواجهة للضوء بضربها في تدرج خطي أفقي/قطري
```

## 7) جسيمات وغبار
ارسم نقاطًا عشوائية بأحجام متفاوتة على طبقة سوداء، غبّشها بدرجات مختلفة (بعضها أمام الشخصية وبعضها خلفها لإحساس العمق)، وادمجها بـ screen.

## 8) حبيبات فيلم وانحراف لوني
```python
grain = np.random.normal(0,0.025,x.shape[:2])[...,None]; x = np.clip(x+grain,0,1)
# انحراف لوني: أزح قناة R بمقدار 1-2 بكسل و B بالعكس، ومرّر بقناع يقوي الأطراف فقط
```

## 9) طباعة
```python
import subprocess; print(subprocess.run(["fc-list",":lang=ja","file"],capture_output=True,text=True).stdout[:500])
font = ImageFont.truetype("/usr/share/fonts/opentype/noto/NotoSerifCJK-Black.ttc", size)  # تأكد من المسار
d = ImageDraw.Draw(layer)
# نص عمودي: ارسم كل حرف على حدة بخطوات y ثابتة
# نص خلف الشخصية: ارسم النص على طبقة مستقلة ثم ادمجها قبل طبقة الشخصية
```
تباعد الأحرف وتسلسل الأحجام: العنوان كبير جدًا، الثانوي صغير بتباعد واسع. تحقق من `d.textbbox` أن النص داخل الإطار.

## 10) أخطاء شائعة
- حواف مسننة: اعمل بدقة مضاعفة ثم صغّر، أو غبّش القناع بـ 1px.
- ألوان مفرطة التشبع: حدّ التشبع بعد كل تأثير.
- نص يغطي الوجه: احسب مربع الوجه (قرابة أعلى يمين الصورة تحت القبعة) وابتعد عنه.
- لا تحفظ JPEG؛ استخدم PNG دائمًا.
