"""Build the documentation-only HUD review; never modifies public/ runtime.

python3 docs/hud-ui/build_review.py
python3 docs/hud-ui/build_review.py --inline-output /workspace/long-feud-hud-review.html

The optional inline copy embeds a resized WebP of the existing original concept
plate and needs Pillow. The repository preview uses the original relative asset.
"""

from pathlib import Path
import argparse
import base64
import io


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--inline-output", type=Path)
    args = parser.parse_args()
    folder = Path(__file__).resolve().parent
    source = (folder / "mockup.fragment.html").read_text()
    if "<!doctype" in source.lower() or "<html" in source.lower():
        raise SystemExit("Expected an HTML fragment, not a complete document")
    header = (
        '<!doctype html>\n<html lang="en">\n<head>\n'
        '<meta charset="utf-8">\n'
        '<meta name="viewport" content="width=device-width, initial-scale=1">\n'
        '<title>Long Feud — HUD design review</title>\n'
        '<meta name="description" content="Documentation-only HUD study with '
        'illustrative scenarios. Not an implemented game feature.">\n'
        '<style>body{margin:0;background:#101a22}</style>\n'
        '</head>\n<body>\n'
    )
    destination = folder / "mockup.html"
    destination.write_text(header + source + "\n</body>\n</html>\n")
    print(f"Built {destination.relative_to(folder)}")
    if args.inline_output:
        from PIL import Image
        relative_art = "../../public/art/images/07-reading-the-descent-v1.png"
        art = Image.open((folder / relative_art).resolve()).convert("RGB")
        art.thumbnail((1400, 900))
        buffer = io.BytesIO()
        art.save(buffer, format="WEBP", quality=84, method=6)
        encoded = base64.b64encode(buffer.getvalue()).decode("ascii")
        inline = source.replace(relative_art, "data:image/webp;base64," + encoded)
        if len(inline.encode()) >= 1024 * 1024:
            raise SystemExit("Inline review exceeds the 1 MiB limit")
        args.inline_output.write_text(inline)
        print(f"Built inline review ({len(inline.encode()):,} bytes)")


if __name__ == "__main__":
    main()
