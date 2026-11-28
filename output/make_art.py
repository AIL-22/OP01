import os
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops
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
    big.save("output/work/upscaled_base.png")

    # 2. Character Segmentation & Mask Refinement
    mask_raw = remove(big, only_mask=True)
    mask_np = np.array(mask_raw).astype(np.float32) / 255.0
    # Clean up mask edges
    mask_np = cv2.GaussianBlur(mask_np, (0, 0), 1.0)
    mask_np = np.clip(mask_np * 1.05, 0, 1)
    mask = Image.fromarray((mask_np * 255).astype(np.uint8))
    mask.save("output/work/refined_mask.png")

    char_np = np.array(big).astype(np.float32) / 255.0
    alpha_np = mask_np[..., None]
    
    # Rim light on character
    kernel = np.ones((5, 5), np.uint8)
    mask_cv = (mask_np * 255).astype(np.uint8)
    mask_dilated = cv2.dilate(mask_cv, kernel, iterations=1)
    mask_eroded = cv2.erode(mask_cv, kernel, iterations=1)
    rim_mask = cv2.GaussianBlur((mask_dilated.astype(float) - mask_eroded.astype(float)) / 255.0, (0, 0), 2.5)
    
    yy_grid_c, xx_grid_c = np.mgrid[0:H_big, 0:W_big].astype(np.float32) / W_big
    dir_factor = np.clip(1.3 - xx_grid_c * 0.7, 0.2, 1.6)
    rim_colored = rim_mask[..., None] * dir_factor[..., None] * np.array([1.0, 0.75, 0.4]).reshape(1, 1, 3) * 0.9
    char_rgb_lit = np.clip(char_np + rim_colored * alpha_np, 0, 1)
    char_lit_rgba = np.concatenate([char_rgb_lit, alpha_np], axis=-1)
    char_img = Image.fromarray((char_lit_rgba * 255).astype(np.uint8))
    char_img.save("output/layers/character.png")

    # 3. Background & Deep Twilight Sky with Aurora
    bg_canvas = Image.new("RGB", (W_big, H_big), (15, 10, 25))
    yy, xx = np.mgrid[0:H_big, 0:W_big].astype(np.float32) / H_big
    xx_w = xx * (W_big / H_big)
    
    # Sky gradient: dark purple/indigo top to crimson/gold bottom-left
    sun_x, sun_y = 0.18, 0.82
    dist_sun = np.hypot(xx_w - sun_x * (W_big/H_big), (yy - sun_y) * 1.3)
    sun_glow = np.exp(-dist_sun * 2.8)[..., None]
    
    top_color = np.array([0.06, 0.04, 0.12])
    mid_color = np.array([0.35, 0.12, 0.22])
    horizon_color = np.array([0.95, 0.55, 0.20])
    
    sky = top_color * (1 - yy)[..., None] + mid_color * yy[..., None] * 0.7 + horizon_color * sun_glow * 1.4
    
    # Aurora / soft glowing bands (green-blue & crimson waves)
    aurora1 = np.sin(xx_w * 4.0 + yy * 8.0) * 0.5 + 0.5
    aurora2 = np.cos(xx_w * 3.0 - yy * 6.0) * 0.5 + 0.5
    aurora_color = np.array([0.15, 0.45, 0.40]).reshape(1, 1, 3) * aurora1[..., None] * np.clip(1.2 - yy, 0, 1)[..., None] * 0.35
    crimson_ribbon = np.array([0.80, 0.20, 0.40]).reshape(1, 1, 3) * aurora2[..., None] * np.clip(yy - 0.2, 0, 1)[..., None] * 0.3
    
    sky = np.clip(sky + aurora_color + crimson_ribbon, 0, 1)
    bg_img = Image.fromarray((sky * 255).astype(np.uint8))
    bg_img.save("output/layers/background.png")

    # 4. Floating Islands Layer (with aerial perspective & ruins)
    islands_canvas = Image.new("RGBA", (W_big, H_big), (0, 0, 0, 0))
    d_isl = ImageDraw.Draw(islands_canvas)
    
    # Define 4 floating islands (polygons + details)
    # Island data: (points, base_color, ruins_poly)
    # We will draw them using numpy/cv2 for textured noise or PIL polygon with shading
    islands_np = np.zeros((H_big, W_big, 4), dtype=np.float32)
    
    island_defs = [
        # Far island (small, hazy)
        {
            'poly': [(int(W_big * 0.25), int(H_big * 0.30)), (int(W_big * 0.38), int(H_big * 0.28)), (int(W_big * 0.31), int(H_big * 0.45))],
            'color': (0.18, 0.15, 0.25, 0.8),
            'ruins': [(int(W_big * 0.30), int(H_big * 0.28)), (int(W_big * 0.32), int(H_big * 0.25))]
        },
        # Mid-distance island (larger)
        {
            'poly': [(int(W_big * 0.08), int(H_big * 0.42)), (int(W_big * 0.30), int(H_big * 0.38)), (int(W_big * 0.20), int(H_big * 0.62))],
            'color': (0.22, 0.18, 0.32, 1.0),
            'ruins': [(int(W_big * 0.15), int(H_big * 0.40)), (int(W_big * 0.18), int(H_big * 0.35)), (int(W_big * 0.22), int(H_big * 0.37))]
        },
        # Right mid island
        {
            'poly': [(int(W_big * 0.42), int(H_big * 0.35)), (int(W_big * 0.58), int(H_big * 0.32)), (int(W_big * 0.50), int(H_big * 0.52))],
            'color': (0.20, 0.16, 0.28, 0.9),
            'ruins': [(int(W_big * 0.46), int(H_big * 0.33)), (int(W_big * 0.49), int(H_big * 0.29))]
        }
    ]
    
    islands_pil_canvas = Image.new("RGBA", (W_big, H_big), (0, 0, 0, 0))
    d_pil = ImageDraw.Draw(islands_pil_canvas)
    
    for isl in island_defs:
        poly = isl['poly']
        # Add slight jagged/irregular bottom
        d_pil.polygon(poly, fill=tuple(int(c * 255) for c in isl['color']))
        # Draw ruins (pillars/arches) on top
        for r in isl['ruins']:
            d_pil.rectangle([r[0]-int(3*S), r[1]-int(15*S), r[0]+int(3*S), r[1]], fill=(30, 25, 45, 230))
            d_pil.arc([r[0]-int(8*S), r[1]-int(25*S), r[0]+int(8*S), r[1]-int(10*S)], start=0, end=180, fill=(30, 25, 45, 230), width=int(2*S))
            
    # Add rock texture noise and aerial perspective haze
    isl_arr = np.array(islands_pil_canvas).astype(np.float32) / 255.0
    noise = np.random.normal(0, 0.05, isl_arr.shape[:2])[..., None]
    isl_arr[..., :3] = np.clip(isl_arr[..., :3] + noise * isl_arr[..., 3:], 0, 1)
    
    # Warm rim light on bottom-left of islands
    yy_i, xx_i = np.mgrid[0:H_big, 0:W_big].astype(np.float32) / W_big
    rim_isl = (np.clip(1.5 - xx_i * 2.0 - yy_i, 0, 1))[..., None] * isl_arr[..., 3:]
    isl_arr[..., :3] = np.clip(isl_arr[..., :3] + rim_isl * np.array([0.9, 0.6, 0.3]).reshape(1, 1, 3) * 0.4, 0, 1)
    
    # Aerial perspective: blend distant islands with sky color
    sky_arr = sky[..., :3] if sky.shape[-1] == 3 else sky
    haze_factor = 0.3
    isl_arr[..., :3] = isl_arr[..., :3] * (1 - haze_factor * yy_i[..., None]) + sky_arr * (haze_factor * yy_i[..., None]) * isl_arr[..., 3:]
    
    islands_img = Image.fromarray((isl_arr * 255).astype(np.uint8))
    islands_img.save("output/layers/islands.png")

    # 5. Volumetric God-Rays & Bloom (Lights Layer)
    yy_grid_l, xx_grid_l = np.mgrid[0:H_big, 0:W_big].astype(np.float32)
    origin_l = (W_big * 0.15, H_big * 0.85)
    dx_l, dy_l = xx_grid_l - origin_l[0], yy_grid_l - origin_l[1]
    ang_l = np.arctan2(dy_l, dx_l)
    dist_l = np.hypot(dx_l, dy_l) / max(H_big, W_big)
    rays = (np.sin(ang_l * 50) * 0.5 + 0.5) ** 6
    falloff_l = np.clip(1 - dist_l / 1.1, 0, 1) ** 1.3
    ray_layer = (rays * falloff_l * 0.5)[..., None] * np.array([1.0, 0.7, 0.35]).reshape(1, 1, 3)
    ray_layer = cv2.GaussianBlur(ray_layer, (0, 0), 40)
    
    bright = np.clip(sky - 0.5, 0, 1)
    bloom_img = cv2.GaussianBlur(bright, (0, 0), 45)
    
    light_combined = np.clip(ray_layer + bloom_img * 0.6, 0, 1)
    light_img = Image.fromarray((light_combined * 255).astype(np.uint8))
    light_img.save("output/layers/lights.png")

    # 6. Magical Particles & Sparks (Particles Layer)
    particles_canvas = Image.new("RGBA", (W_big, H_big), (0, 0, 0, 0))
    d_pt = ImageDraw.Draw(particles_canvas)
    
    np.random.seed(42)
    num_particles = 120
    for _ in range(num_particles):
        px = np.random.randint(0, W_big)
        py = np.random.randint(0, H_big)
        radius = np.random.choice([1, 2, 3, 5, 8]) * S
        alpha = np.random.randint(80, 220)
        color = (255, 210, 120, alpha) if np.random.rand() > 0.3 else (255, 100, 150, alpha)
        d_pt.ellipse([px - radius, py - radius, px + radius, py + radius], fill=color)
        
    # Rising sparks from bottom-right
    for _ in range(40):
        sx = np.random.randint(int(W_big * 0.6), W_big)
        sy = np.random.randint(int(H_big * 0.7), H_big)
        r = np.random.randint(1, 3) * S
        d_pt.ellipse([sx - r, sy - r * 3, sx + r, sy + r * 3], fill=(255, 240, 180, 200))
        
    particles_canvas.save("output/layers/particles.png")

    # 7. Runes & Magical Circle (Graphics / Runes Layer)
    # Thin magical circle behind character & runes on cloak edge
    runes_canvas = Image.new("RGBA", (W_big, H_big), (0, 0, 0, 0))
    d_rn = ImageDraw.Draw(runes_canvas)
    
    # Magical circle behind character (center around character position)
    cx, cy = int(W_big * 0.78), int(H_big * 0.55)
    circle_r = int(220 * S)
    d_rn.ellipse([cx - circle_r, cy - circle_r, cx + circle_r, cy + circle_r], outline=(255, 180, 100, 70), width=int(1 * S))
    d_rn.ellipse([cx - circle_r + int(15*S), cy - circle_r + int(15*S), cx + circle_r - int(15*S), cy + circle_r - int(15*S)], outline=(100, 200, 255, 50), width=int(1 * S))
    
    # Tick marks on circle
    for angle in range(0, 360, 15):
        rad = np.deg2rad(angle)
        x1 = cx + int((circle_r - 5*S) * np.cos(rad))
        y1 = cy + int((circle_r - 5*S) * np.sin(rad))
        x2 = cx + int((circle_r + 5*S) * np.cos(rad))
        y2 = cy + int((circle_r + 5*S) * np.sin(rad))
        d_rn.line([x1, y1, x2, y2], fill=(255, 200, 120, 90), width=int(1 * S))

    # Runes along bottom edge of cloak (where character mask bottom is)
    # We can sample points along the bottom of the character mask
    mask_bin = (mask_np > 0.5).astype(np.uint8)
    y_indices, x_indices = np.where(mask_bin)
    if len(y_indices) > 0:
        # Find lowest points per x column or near bottom
        bottom_y = np.max(y_indices)
        cloak_edge_y = bottom_y - int(30 * S)
        for rx in range(int(W_big * 0.65), int(W_big * 0.95), int(12 * S)):
            d_rn.text((rx, cloak_edge_y), "• 𐌈 •", fill=(255, 220, 150, 140))

    runes_canvas.save("output/layers/runes.png")

    # 8. Typography & Text Layer (Mandatory Compliance)
    text_canvas = Image.new("RGBA", (W_big, H_big), (0, 0, 0, 0))
    d_txt = ImageDraw.Draw(text_canvas)
    
    font_path_serif = "/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc"
    font_path_sans = "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc"
    
    # Check text bounding box for 浦原喜助 to ensure '助' is fully inside with >= 3% margin from bottom
    jp_text = "浦原喜助"
    font_size_jp = int(52 * S)
    font_jp = ImageFont.truetype(font_path_serif, font_size_jp)
    
    start_x = int(70 * S)
    start_y = int(140 * S)
    
    # Measure vertical stack of 4 characters
    char_spacing = int(60 * S)
    total_text_height = 4 * char_spacing
    
    # Verify bottommost character position
    bottom_y_text = start_y + total_text_height
    max_allowed_y = H_big * 0.97
    if bottom_y_text > max_allowed_y:
        font_size_jp = int(42 * S)
        font_jp = ImageFont.truetype(font_path_serif, font_size_jp)
        char_spacing = int(48 * S)
        start_y = int(120 * S)

    # Semi-transparent dark panel behind text for readability & contrast
    panel_box = [int(50 * S), int(100 * S), int(220 * S), start_y + 4 * char_spacing + int(30 * S)]
    d_txt.rectangle(panel_box, fill=(10, 8, 18, 160), outline=(255, 200, 120, 100), width=int(1*S))

    # Draw vertical Japanese text character by character
    for i, ch in enumerate(jp_text):
        cy_pos = start_y + i * char_spacing
        d_txt.text((start_x + int(10*S), cy_pos), ch, font=font_jp, fill=(255, 235, 200, 255))

    # Secondary text: URAHARA KISUKE & 夕暮れ and technical coordinates ONLY. NO BLEACH ARCHIVES or OPTIMIZED!
    font_en = ImageFont.truetype(font_path_sans, int(22 * S))
    font_small = ImageFont.truetype(font_path_sans, int(14 * S))
    
    d_txt.text((start_x + int(75 * S), start_y + int(10 * S)), "URAHARA KISUKE", font=font_en, fill=(240, 240, 240, 220))
    d_txt.text((start_x + int(75 * S), start_y + int(42 * S)), "夕暮れ", font=font_jp, fill=(255, 160, 100, 210))
    d_txt.text((start_x + int(10 * S), H_big - int(70 * S)), "35.6762° N, 139.6503° E // 03", font=font_small, fill=(200, 200, 200, 180))

    text_canvas.save("output/layers/text.png")

    # 9. Composite All Layers Together (Back to Front)
    # Background
    comp_np = sky.copy()
    
    # Blend Islands
    isl_np = isl_arr.copy()
    comp_np = comp_np * (1 - isl_np[..., 3][..., None]) + isl_np[..., :3] * isl_np[..., 3][..., None]
    
    # Blend Lights (God-rays & bloom) with screen mode
    light_np = light_combined.copy()
    comp_np = 1.0 - (1.0 - comp_np) * (1.0 - light_np * 0.7)
    
    # Convert to PIL Image for alpha_composite convenience
    composite = Image.fromarray((np.clip(comp_np, 0, 1) * 255).astype(np.uint8)).convert("RGBA")
    
    # Blend Runes & Magical Circle
    composite.alpha_composite(runes_canvas)
    
    # Blend Character (lit)
    composite.alpha_composite(char_img)
    
    # Blend Particles & Sparks
    composite.alpha_composite(particles_canvas)
    
    # Blend Text & Graphics
    composite.alpha_composite(text_canvas)

    # 10. Final Post-Processing (Film Grain & Chromatic Aberration)
    final_rgb = composite.convert("RGB")
    final_np = np.array(final_rgb).astype(np.float32) / 255.0
    
    # Film grain
    grain = np.random.normal(0, 0.02, final_np.shape[:2])[..., None]
    final_np = np.clip(final_np + grain, 0, 1)
    
    # Subtle chromatic aberration on edges
    r = final_np[..., 0]
    g = final_np[..., 1]
    b = final_np[..., 2]
    r_shifted = np.roll(r, 2, axis=1)
    b_shifted = np.roll(b, -2, axis=1)
    
    yy_ab, xx_ab = np.mgrid[0:H_big, 0:W_big].astype(np.float32) / W_big
    edge_mask = np.clip(np.abs(xx_ab - 0.5) * 2 - 0.6, 0, 1)[..., None]
    
    final_np[..., 0] = r * (1 - edge_mask[..., 0]) + r_shifted * edge_mask[..., 0]
    final_np[..., 2] = b * (1 - edge_mask[..., 0]) + b_shifted * edge_mask[..., 0]

    final_img = Image.fromarray((np.clip(final_np, 0, 1) * 255).astype(np.uint8))
    
    # Verify dimensions
    assert final_img.size[0] >= 2208 and final_img.size[1] >= 1140, f"Dimensions {final_img.size} are below required 2208x1140!"
    
    # Save final output
    os.makedirs("output", exist_ok=True)
    final_img.save("output/final.png", "PNG", optimize=True)
    print(f"Successfully generated output/final.png with size {final_img.size} and all layers!")

if __name__ == "__main__":
    main()
