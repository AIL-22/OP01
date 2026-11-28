---
name: epic-2-5d
description: وصفات جاهزة لعروض HTML سينمائية بعمق 2.5D بلا مكتبات (بارالاكس، انتقالات clip-path، جسيمات Canvas، إمالة ثلاثية الأبعاد، نص متدرج). حمّلها عند أي عرض أو صفحة حركية.
---
# مهارة: 2.5D سينمائي بلا مكتبات

## قواعد ذهبية
1. حرّك فقط: `transform`, `opacity`, `filter`, `clip-path`. ممنوع تحريك width/height/top/left.
2. `will-change: transform` فقط على العنصر الذي يتحرك الآن.
3. العمق وهم: ثلاث إلى ست طبقات لكل مشهد (خلفية بعيدة، وسطى، أمامية، جسيمات). الأبعد أبطأ وأبهت وأكثر ضبابًا، والأقرب أسرع وأكبر وأحد.
4. **العربية متصلة الحروف: قسّم النص إلى كلمات فقط ولا تقسّمه إلى حروف أبدًا.**
5. لا مكتبات خارجية ولا صور بعيدة ولا خطوط خارجية. كل شيء SVG مضمّن أو CSS أو Canvas 2D.
6. احترم `prefers-reduced-motion` (عطّل الحركات الثقيلة).

## وصفات (JS/CSS)
### بارالاكس بالمؤشر عبر متغيرات CSS
```js
const layers=[...document.querySelectorAll('[data-depth]')];
let tx=0,ty=0,cx=0,cy=0;
addEventListener('pointermove',e=>{tx=(e.clientX/innerWidth-.5);ty=(e.clientY/innerHeight-.5)});
(function loop(){cx+=(tx-cx)*.06;cy+=(ty-cy)*.06;
 layers.forEach(l=>{const d=+l.dataset.depth;l.style.transform=`translate3d(${cx*d*-40}px,${cy*d*-24}px,0)`});
 requestAnimationFrame(loop)})();
```
### انتقال القزحية (Iris) بـ clip-path
```css
.slide{clip-path:circle(0% at var(--cx,50%) var(--cy,50%));transition:clip-path 1.1s cubic-bezier(.77,0,.18,1)}
.slide.active{clip-path:circle(150% at var(--cx,50%) var(--cy,50%))}
```
### انتقال الستائر (Curtain)
أنشئ 4 ألواح عمودية فوق المشهد، وحرّكها بـ `clip-path: inset(0 0 100% 0)` إلى `inset(0)` بتأخير متدرّج 80ms ثم اكشفها.
### مسح قطري
`clip-path: polygon(0 0,0 0,0 100%,0 100%)` إلى `polygon(0 0,130% 0,100% 100%,0 100%)`
### قلب ثلاثي الأبعاد بين مشهدين
الحاوية `perspective:1400px`، والمشهد الخارج `rotateX(40deg) translateZ(-300px)` مع opacity 0، والداخل من `rotateX(-40deg)` إلى 0.
### إمالة البطاقات 3D
```js
card.addEventListener('pointermove',e=>{const r=card.getBoundingClientRect();
 const x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;
 card.style.transform=`perspective(900px) rotateY(${x*14}deg) rotateX(${-y*14}deg) translateZ(0)`});
card.addEventListener('pointerleave',()=>card.style.transform='');
```
### ظهور الكلمات بالتدرج (عربي آمن)
```js
function splitWords(el){const w=el.textContent.trim().split(/\s+/);el.textContent='';
 w.forEach((t,i)=>{const s=document.createElement('span');s.className='w';s.textContent=t+' ';
  s.style.setProperty('--i',i);el.appendChild(s)})}
```
```css
.w{display:inline-block;opacity:0;transform:translateY(40px) rotateX(-50deg);filter:blur(8px)}
.active .w{opacity:1;transform:none;filter:none;transition:all .8s cubic-bezier(.2,.8,.2,1) calc(var(--i)*70ms + 350ms)}
```
### عدّاد يصعد بتخفيف
```js
function count(el,to,ms=1800){const t0=performance.now();
 (function f(t){const k=Math.min(1,(t-t0)/ms),e=1-Math.pow(1-k,3);
  el.textContent=Math.round(to*e).toLocaleString('en-US');if(k<1)requestAnimationFrame(f)})(t0)}
```
### جسيمات Canvas خفيفة
مصفوفة ثابتة (80 إلى 140 جسيمًا) تُعاد تدويرها ولا تُنشأ كل إطار، و`devicePixelRatio` بحد أقصى 2، و`globalCompositeOperation='lighter'` للتوهج، وإيقاف الحلقة عند `document.hidden`.
### رسم خط يتحرك (SVG)
`stroke-dasharray: L; stroke-dashoffset: L` ثم انقله إلى 0 بـ transition.
### طباعة ضخمة خلف النص (Bleed typography)
رقم ضخم بـ `font-size:clamp(8rem,30vw,28rem); color:transparent; -webkit-text-stroke:2px rgba(255,255,255,.18)` خلف المحتوى.

## تحقق قبل التسليم
استخرج وسم script وشغّل `node --check` عليه، وتأكد أن لا شيء يخرج عن الشاشة أفقيًا على 390px و1280px، وأن كل مشهد فيه ثلاث طبقات عمق على الأقل.
