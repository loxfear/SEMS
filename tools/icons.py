"""Icon set: emoji -> icon id. Run `python tools/icons.py` after adding SVGs to assets/icons/src.
Builds assets/icons.svg (one sprite) and js/iconmap.js (which emojis have an icon). Emojis without an icon stay emojis."""
import os, re, json
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ICONS = {  # id: (emoji, what to draw)
  'coin': ('🪙', 'a worn silver-grey coin, slightly tilted, with a simple stamped emblem'),
  'sun': ('☀️', 'a warm yellow sun (no face) with short chunky rays'),
  'moon': ('🌙', 'a crescent moon with a tiny star'),
  'solo': ('👤', 'a single person bust (head and shoulders), sea blue'),
  'online': ('👥', 'two person busts, one in front of the other, sea blue'),
  'hammer': ('🔨', 'a claw hammer, wooden handle, grey head, diagonal'),
  'map': ('🗺️', 'a folded paper map with three panels, green land and a red location pin'),
  'menu': ('☰', 'three thick rounded horizontal bars (a menu icon) in cream with the brown outline'),
  'close': ('✕', 'a bold rounded X in brick red'),
  'check': ('✓', 'a bold rounded tick in teal'),
  'done': ('✅', 'a teal rounded square with a cream tick'),
  'briefcase': ('💼', 'a brown leather briefcase with a handle'),
  'home': ('🏠', 'a little house: rust roof, cream walls, wooden door, one window'),
  'clipboard': ('📋', 'a clipboard with a paper sheet and lines'),
  'handshake': ('🤝', 'two hands shaking, simple mitten-like shapes, two skin tones'),
  'target': ('🎯', 'a dartboard (brick red and cream rings) with a dart in the bullseye'),
  'trophy': ('🏆', 'a muted brass trophy cup with two handles on a small base'),
  'sound': ('🔊', 'a speaker with two sound waves'),
  'mute': ('🔇', 'a speaker with a red slash through it'),
  'sparkles': ('✨', 'three warm-yellow four-pointed sparkles of different sizes'),
  'battery': ('🔋', 'an olive-green battery, horizontal, mostly full'),
  'chart': ('📊', 'a bar chart with three bars (teal, mustard, rust) on a paper card'),
  'brain': ('🧠', 'a dusty-pink cartoon brain'),
  'link': ('🔗', 'two chain links joined, diagonal'),
  'dice': ('🎲', 'a white die in 3/4 view showing pips'),
  'phone': ('📱', 'a smartphone with a teal screen'),
  'bus': ('🚌', 'a mustard bus from the side with two wheels'),
  'mailbox': ('📫', 'a rural mailbox on a post with a red flag up'),
  'party': ('🎉', 'a party popper cone shooting confetti'),
  'crown': ('👑', 'a brass crown with three points and brick-red gems'),
  'bin': ('🗑️', 'a dented grey bin with lid'),
  'music': ('🎵', 'two joined music notes'),
  'fire': ('🔥', 'a flame, rust-orange outside and warm yellow inside'),
  'palette': ('🎨', "a painter's palette with paint blobs"),
  'beer': ('🍺', 'a beer mug with foam spilling over'),
  'chat': ('💬', 'a cream speech bubble with three dots'),
  'door': ('🚪', 'a wooden door with a gold knob, front view'),
  'gift': ('🎁', 'a gift box with a ribbon and bow'),
  'wrench': ('🔧', 'a grey spanner/wrench, diagonal'),
  'pan': ('🍳', 'a frying pan with a fried egg'),
  'heart': ('❤️', 'a plump brick-red heart'),
  'star': ('⭐', 'a plump mustard five-pointed star with rounded points'),
  'coffee': ('☕', 'a cream coffee mug with steam (like the needs bar in the concept)'),
  'sofa': ('🛋️', 'a cosy two-seater sofa, front view'),
  'picture': ('🖼️', 'a framed picture of hills and a sun'),
  'broom': ('🧹', 'a broom with straw bristles, diagonal'),
  'moneybag': ('💰', 'a sack of money tied at the top with a coin symbol'),
  'cash': ('💸', 'a banknote with little wings'),
  'water': ('💧', 'a sea-blue water drop'),
  'bed': ('🛏️', 'a bed with a pillow and blanket, side view'),
  'toilet': ('🚽', 'a cream toilet, side view'),
  'bath': ('🛁', 'a bathtub with bubbles'),
  'tv': ('📺', 'an old-school wooden TV with antennae'),
  'pizza': ('🍕', 'a slice of pizza with pepperoni'),
  'receipt': ('🧾', 'a paper receipt with a zigzag bottom edge and lines'),
  'box': ('📦', 'a cardboard box with tape'),
  'laptop': ('💻', 'an open laptop'),
  'burger': ('🍔', 'a burger with bun, lettuce, patty and cheese'),
  'energy': ('⚡', 'a mustard-yellow lightning bolt'),
  'soap': ('🧼', 'a dusty-pink soap bar with bubbles'),
  'muscle': ('💪', 'a flexed cartoon arm/bicep'),
  'cool': ('😎', 'a skin-tone face with dark sunglasses and a smirk, in the sleepy-eyed style of the concepts'),
  'letter': ('✉️', 'a plain paper envelope, flap closed, slightly tilted (a letter or note, nothing romantic)'),
  'poo': ('💩', 'a cartoon swirl of poo with a cheeky grin'),
  'peach': ('🍑', 'a peach (bum-shaped), orange-pink with a leaf'),
  'plant': ('🌿', 'a green sprig with leaves'),
  'tree': ('🌳', 'a round leafy tree with a trunk'),
  'cat': ('🐈', 'a sitting grey tabby cat, side view (like the sleeping cat in the concept)'),
  'mic': ('🎤', 'a handheld microphone'),
  'duck': ('🦆', 'a mallard duck, side view, muted colours'),
  # meaning-first additions (2026-12-05): faces for the mood button, build-mode tabs and categories, camera
  'shower': ('🚿', 'a shower head on a bent pipe with three water drops falling (the Hygiene need, as in the concept needs bar)'),
  'camera': ('🎥', 'a small film camera with a lens, seen from the side (button: the camera follows your character)'),
  'hand': ('✋', 'an open hand, palm facing out, skin tone (button: free camera, drag to look around)'),
  'roller': ('🖌️', 'a paint roller with a rust-red roller and wooden handle, a stripe of paint under it (build mode: Floors / paint)'),
  'plot': ('🪧', 'a small wooden "for sale" sign stuck in a patch of grass (build mode: buy Land)'),
  'bricks': ('🧱', 'a short section of brick wall, three rows, rust bricks with cream mortar (build mode: Walls)'),
  'pottedplant': ('🪴', 'a leafy plant in a terracotta pot (Decor)'),
  'ladder': ('🪜', 'a wooden step ladder / short flight of stairs, 3/4 view (Stairs)'),
  'sprout': ('🌱', 'a seedling with two leaves in a mound of soil (Growing)'),
  'face_great': ('😄', 'MOOD FACE, very happy: a round cartoon head in the style of the concept characters (skin tone, warm outline, heavy-lidded eyes) but with a big open grin and raised brows'),
  'face_ok': ('🙂', 'MOOD FACE, fine: same head, heavy-lidded sleepy eyes, small content smile (the default look of the concept characters)'),
  'face_meh': ('😐', 'MOOD FACE, meh: same head, half-closed unimpressed eyes, flat straight mouth'),
  'face_sad': ('😟', 'MOOD FACE, worried: same head, eyebrows tilted up in the middle, small frown, maybe a sweat drop'),
  'face_awful': ('😫', 'MOOD FACE, wrecked: same head, eyes squeezed shut, open wailing mouth, bags under the eyes, a little greenish tint'),
}
def main():
    src = os.path.join(ROOT, 'assets/icons/src'); out, have = [], {}
    for id_, (emo, _) in ICONS.items():
        p = os.path.join(src, id_ + '.svg')
        if not os.path.exists(p): continue
        s = open(p, encoding='utf-8').read()
        m = re.search(r'<svg([^>]*)>(.*)</svg>', s, re.S); assert m, p
        attrs = dict(re.findall(r'([\w:-]+)="([^"]*)"', m.group(1))); box = attrs.pop('viewBox')
        for k in ('xmlns', 'width', 'height', 'xmlns:xlink'): attrs.pop(k, None)
        body = re.sub(r'<!--.*?-->', '', m.group(2), flags=re.S).strip()
        if attrs: body = '<g ' + ' '.join(f'{k}="{v}"' for k, v in attrs.items()) + '>' + body + '</g>'  # (the outline style sits on <svg>)
        body = re.sub(r'\s*\n\s*', ' ', body)
        out.append(f'<symbol id="i-{id_}" viewBox="{box}">{body}</symbol>')
        have[emo] = id_
    open(os.path.join(ROOT, 'assets/icons.svg'), 'w', encoding='utf-8', newline='\n').write(
        '<svg xmlns="http://www.w3.org/2000/svg">\n' + '\n'.join(out) + '\n</svg>\n')
    open(os.path.join(ROOT, 'js/iconmap.js'), 'w', encoding='utf-8', newline='\n').write(
        '// Made by tools/icons.py — which emojis have a drawn icon in assets/icons.svg.\nexport const ICON_OF = ' + json.dumps(have, ensure_ascii=False, indent=0) + ';\n')
    print(len(have), 'icons; missing:', ' '.join(i for i in ICONS if not os.path.exists(os.path.join(src, i + '.svg'))) or 'none')
if __name__ == '__main__':
    import sys
    if sys.argv[1:] == ['brief']:
        sys.stdout.reconfigure(encoding='utf-8')
        for id_, (emo, what) in ICONS.items(): print(f'- `{id_}` ({emo}): {what}')
    else: main()
