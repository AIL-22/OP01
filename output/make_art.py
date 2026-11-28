import os
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops
import numpy as np
import cv2
from rembg import remove

def main():
    os.makedirs("output/layers", exist_ok=True)
    os.makedirs("output/work", exist_ok=True)

    # 1. Setup & Upscale
    src_path = "assets/input/source.jpg"
    src = Image.open(src_path).convert("RGB")
    W, H = src.size
    S = 3
    W_big, H_big = W * S, H * S
    big = src.resize((W_big, H_big), Image.LANCZOS).filter(ImageFilter.UnsharpMask(radius=2, percent=60, threshold=3))
    
    # Save base upscaled for reference
    big.save("output/work/upscaled_base.png")

    # 2. Character Segmentation
    mask_raw = remove(big, only_mask=True)
    mask_np = np.array(mask_raw).astype(np.float32) / 255.0
    mask_np = cv2.GaussianBlur(mask_np, (0, 0), 1.2)
    mask_np = np.clip(mask_np * 1.1, 0, 1)
    mask = Image.fromarray((mask_np * 255).astype(np.uint8))
    mask.save("output/work/refined_mask.png")

    char_np = np.array(big).astype(np.float32) / 255.0
    alpha_np = mask_np[..., None]
    char_rgba = np.concatenate([char_np, alpha_np], axis=-1)
    
    char_img = Image.fromarray((char_rgba * 255).astype(np.uint8))
    char_img.save("output/layers/character.png")

    # 3. Background Generation & Enhancement
    big_cv = cv2.cvtColor(np.array(big), cv2.COLOR_RGB2BGR)
    mask_cv = (mask_np * 255).astype(np.uint8)
    
    bg_inpainted = cv2.inpaint(big_cv, mask_cv, inpaintRadius=5, flags=cv2.INPAINT_TELEA)
    bg_rgb = cv2.cvtColor(bg_inpainted, cv2.COLOR_BGR2RGB).astype(np.float32) / 255.0

    lum = (0.299 * bg_rgb[..., 0] + 0.587 * bg_rgb[..., 1] + 0.114 * bg_rgb[..., 2])[..., None]
    shadow_tint = np.array([0.08, 0.18, 0.28]).reshape(1, 1, 3)
    high_tint = np.array([1.0, 0.65, 0.25]).reshape(1, 1, 3)
    
    bg_graded = bg_rgb * (1 - 0.3) + 0.3 * (shadow_tint * (1 - lum) + high_tint * lum)
    
    yy, xx = np.mgrid[0:H_big, 0:W_big].astype(np.float32) / np.array([H_big, W_big], dtype=np.float32)[:, None, None]
    
    sun_x, sun_y = 0.2, 0.8
    dist_sun = np.hypot(xx - sun_x, (yy - sun_y) * 1.5)
    sun_glow = np.exp(-dist_sun * 3.5)[..., None]
    
    sunset_palette = np.array([0.95, 0.45, 0.15]).reshape(1, 1, 3)
    sky_palette = np.array([0.15, 0.08, 0.25]).reshape(1, 1, 3)
    
    sky_grad = sky_palette * (1 - yy)[..., None] + sunset_palette * sun_glow * 1.5
    bg_graded = np.clip(bg_graded * 0.7 + sky_grad * 0.4, 0, 1)

    bg_img = Image.fromarray((bg_graded * 255).astype(np.uint8))
    bg_img.save("output/layers/background.png")

    # 4. Light Rays & Bloom & Atmosphere Layer
    h, w = H_big, W_big
    yy_grid, xx_grid = np.mgrid[0:h, 0:w].astype(np.float32)
    origin = (w * 0.15, h * 0.85)
    dx, dy = xx_grid - origin[0], yy_grid - origin[1]
    ang = np.arctan2(dy, dx)
    dist = np.hypot(dx, dy) / max(h, w)
    rays = (np.sin(ang * 45) * 0.5 + 0.5) ** 5
    falloff = np.clip(1 - dist / 1.0, 0, 1) ** 1.2
    ray_layer = (rays * falloff * 0.45)[..., None] * np.array([1.0, 0.75, 0.4]).reshape(1, 1, 3)
    ray_layer = cv2.GaussianBlur(ray_layer, (0, 0), 35)

    bright = np.clip(bg_graded - 0.6, 0, 1)
    bloom_img = cv2.GaussianBlur(bright, (0, 0), 40)
    
    light_combined = np.clip(ray_layer + bloom_img * 0.5, 0, 1)
    light_img = Image.fromarray((light_combined * 255).astype(np.uint8))
    light_img.save("output/layers/lights.png")

    # 5. Rim Light on Character
    kernel = np.ones((5,5), np.uint8)
    mask_dilated = cv2.dilate(mask_cv, kernel, iterations=1)
    mask_eroded = cv2.erode(mask_cv, kernel, iterations=1)
    rim_mask = cv2.GaussianBlur((mask_dilated.astype(float) - mask_eroded.astype(float)) / 255.0, (0,0), 3)
    
    xx_char, yy_char = np.mgrid[0:h, 0:w].astype(np.float32) / w
    dir_factor = np.clip(1.2 - xx_char * 0.8, 0.2, 1.5)
    rim_colored = rim_mask[..., None] * dir_factor[..., None] * np.array([1.0, 0.8, 0.4]).reshape(1, 1, 3) * 0.8
    
    char_rgb_lit = np.clip(char_np + rim_colored * alpha_np, 0, 1)
    char_lit_rgba = np.concatenate([char_rgb_lit, alpha_np], axis=-1)
    char_lit_img = Image.fromarray((char_lit_rgba * 255).astype(np.uint8))

    # 6. Graphics & Typography Layer
    graphics_canvas = Image.new("RGBA", (W_big, H_big), (0, 0, 0, 0))
    d_gfx = ImageDraw.Draw(graphics_canvas)
    
    margin = int(40 * S)
    d_gfx.rectangle([margin, margin, W_big - margin, H_big - margin], outline=(255, 200, 120, 100), width=int(2 * S))
    d_gfx.ellipse([W_big - int(300*S), int(100*S), W_big - int(100*S), int(300*S)], outline=(255, 150, 50, 80), width=int(1*S))

    font_path_serif = "/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc"
    font_path_sans = "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc"
    
    font_large_jp = ImageFont.truetype(font_path_serif, int(64 * S))
    font_med_en = ImageFont.truetype(font_path_sans, int(28 * S))
    font_small = ImageFont.truetype(font_path_sans, int(16 * S))

    jp_text = "浦原喜助"
    start_x = int(80 * S)
    start_y = int(150 * S)
    for i, char in enumerate(jp_text):
        d_gfx.text((start_x, start_y + i * int(75 * S)), char, font=font_large_jp, fill=(255, 220, 180, 230))

    d_gfx.text((int(180 * S), int(155 * S)), "URAHARA KISUKE", font=font_med_en, fill=(240, 240, 240, 200))
    d_gfx.text((int(180 * S), int(195 * S)), "夕暮れ // BLEACH ARCHIVES", font=font_small, fill=(255, 160, 100, 180))
    d_gfx.text((int(80 * S), H_big - int(80 * S)), "SEC.03 // 41.3851° N, 2.1734° E [OPTIMIZED]", font=font_small, fill=(200, 200, 200, 150))

    graphics_canvas.save("output/layers/graphics.png")

    text_canvas = Image.new("RGBA", (W_big, H_big), (0, 0, 0, 0))
    text_canvas.paste(graphics_canvas)
    text_canvas.save("output/layers/text.png")

    # 7. Composite All Layers Together
    bg_pil = bg_img.convert("RGBA")
    light_pil = light_img.convert("RGBA")
    
    bg_np = np.array(bg_pil).astype(np.float32) / 255.0
    light_np = np.array(light_pil).astype(np.float32) / 255.0
    screened_np = 1.0 - (1.0 - bg_np[..., :3]) * (1.0 - light_np[..., :3] * 0.8)
    composite = Image.fromarray((screened_np * 255).astype(np.uint8)).convert("RGBA")

    composite.alpha_composite(char_lit_img)
    composite.alpha_composite(graphics_canvas)

    comp_np = np.array(composite.convert("RGB")).astype(np.float32) / 255.0
    
    grain = np.random.normal(0, 0.02, comp_np.shape[:2])[..., None]
    comp_np = np.clip(comp_np + grain, 0, 1)

    r_chan = comp_np[..., 0]
    g_chan = comp_np[..., 1]
    b_chan = comp_np[..., 2]
    
    r_chan_shifted = np.roll(r_chan, 2, axis=1)
    b_chan_shifted = np.roll(b_chan, -2, axis=1)
    
    yy_ab, xx_ab = np.mgrid[0:h, 0:w].astype(np.float32) / w
    edge_mask = np.clip(np.abs(xx_ab - 0.5) * 2 - 0.5, 0, 1)[..., None]
    
    comp_np[..., 0] = r_chan * (1 - edge_mask[..., 0]) + r_chan_shifted * edge_mask[..., 0]
    comp_np[..., 2] = b_chan * (1 - edge_mask[..., 0]) + b_chan_shifted * edge_mask[..., 0]

    final_img = Image.fromarray((np.clip(comp_np, 0, 1) * 255).astype(np.uint8))
    
    os.makedirs("output", exist_ok=True)
    final_img.save("output/final.png", "PNG", optimize=True)
    print("Successfully generated output/final.png and all layers!")

if __name__ == "__main__":
    main()
