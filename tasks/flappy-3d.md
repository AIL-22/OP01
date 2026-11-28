# مهمة: لعبة Flappy Bird ثلاثية الأبعاد بـ Three.js

> التنفيذ يتم داخل GitHub Actions بلا تفاعل: لا تطرح أسئلة، اختر القرارات بنفسك. اكتب كل المخرجات داخل مجلد `game/` فقط.

## قيود تقنية إضافية (إلزامية)
- يجب أن تعمل اللعبة بفتح `game/index.html` مباشرة من القرص (file://). لذلك **ممنوع ES modules و import/export**؛ استخدم سكربتات عادية (classic scripts) مرتبة بالتحميل، أو ملفًا واحدًا. حمّل Three.js من cdnjs بنسخة مثبتة: `https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js`.
- لا تستخدم أي خدمة خلفية ولا أدوات بناء.
- لا تستخدم `THREE.CapsuleGeometry` ولا `THREE.OrbitControls` (غير متوفرة في r128).
- قبل التسليم تحقق برمجيًا: شغّل `node --check` على كل ملفات JS، واكتب اختبارًا بسيطًا بـ Node لمنطق الفيزياء والتصادم والنتيجة (دون WebGL) وأصلح كل خطأ. لا تترك أي TODO أو عنصر نائب.

---

Build a Complete 3D Flappy Bird Game Using HTML

Act as a senior game developer specializing in 3D browser games, Three.js, JavaScript, physics simulation, and game optimization.

Your task is to build a complete, polished, playable 3D Flappy Bird-inspired game that runs directly in a web browser.

## 1. Technology Stack
- HTML5, CSS3, JavaScript (ES6+), Three.js for 3D rendering, WebGL
- Use CDN libraries where necessary. No backend. No build tools or installation required.
- The entire game must run by opening "index.html".

## 2. 3D Visual Design
Create a genuine 3D environment, not a 2D game with fake depth.

The Bird
- Create a recognizable, colorful 3D bird using actual 3D geometry for its body, wings, eyes, beak, and tail.
- Animate its wings with realistic movement.
- The bird should rotate slightly upward when jumping and tilt downward when falling.
- Add subtle squash-and-stretch effects for more expressive movement.

The Environment
- A 3D world with a beautiful sky; distant clouds with different depths and sizes.
- Green 3D pipes with realistic thickness, shadows, and highlights (cylindrical or box-based geometry).
- A ground plane with a scrolling texture or procedural pattern.
- A sense of depth using lighting, shadows, fog, and perspective.

Camera
- Perspective camera, clear side-view gameplay perspective with visible 3D depth.
- Keep the bird near the center-left of the screen. Smoothly follow the bird vertically within reasonable limits.

## 3. Gameplay Mechanics
- The bird continuously falls due to gravity.
- Tapping, clicking, or pressing Space makes it flap upward.
- The player must navigate through gaps between moving pipes.
- Pipes continuously spawn from the right side and move toward the left.
- Each pipe pair has a randomized vertical position. The gap size remains fair and playable.
- Increase difficulty gradually as the score increases.
- Detect collisions with pipes and the ground.
- Detect successful passage through each pipe pair and increment the score exactly once.

## 4. Physics System
- Gravity, upward flap impulse, maximum falling velocity.
- Bird rotation based on vertical velocity.
- Frame-rate-independent physics using delta time.
- Accurate collision detection using suitable bounding volumes.

## 5. Game Interface
Modern, elegant interface.
- Main Menu: game title, Play button, best score, short control instructions.
- During Gameplay: large score at top center, minimal interface, smooth transitions.
- Game Over: final score, best score, restart button, play-again animation.
- Save the best score using localStorage (wrap in try/catch).

## 6. Effects and Polish
- Particle effects when the bird flaps, small particles when scoring, collision particles when crashing.
- Smooth animations and transitions, subtle camera effects.
- Sound effects generated with the Web Audio API (start audio on first user gesture). Optional mute button.

## 7. Controls
- Mouse click, touchscreen tap, Spacebar, Enter to restart after losing.
- Must work properly on Android phones and desktop browsers.
- Prevent accidental page scrolling when the player taps or presses Space (preventDefault, touch-action: none).

## 8. Performance Optimization
- Target 60 FPS. Avoid creating objects every frame. Reuse geometries and materials.
- Object pooling for pipes and particles. Properly dispose of unused resources.
- Adapt rendering resolution to device performance (setPixelRatio with a cap and dynamic adjustment).
- Smooth on low-end Android devices. No expensive post-processing.

## 9. Code Architecture
Organize into clearly separated modules/sections (as classic scripts or clearly separated sections): SceneManager, BirdController, PhysicsSystem, PipeManager, CollisionSystem, ScoreManager, ParticleSystem, AudioManager, UIManager, GameStateManager. Clean, readable, maintainable code.

## 10. Final Requirements
- Deliver a fully playable game, not a prototype or mockup. No placeholder objects or unfinished mechanics.
- All gameplay systems work together. Test collision detection, scoring, restarting, and mobile controls (by logic tests).
- Fix all JavaScript errors. Works when opening index.html directly.
- Do not sacrifice gameplay quality for visual effects.

## Creative Freedom
Full freedom over bird design, color palette, environment theme, lighting, 3D modeling techniques, animations, and UI design. Aim for the visual quality of a polished indie mobile game while preserving the simple, addictive gameplay.

## Deliverables (inside `game/` only)
- `game/index.html` (entry point; may reference `game/style.css` and `game/js/*.js` classic scripts)
- `game/README.md` — short (Arabic) instructions on how to play
- `game/tests/logic.test.js` — Node logic test
