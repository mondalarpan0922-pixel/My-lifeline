"""ENMI — ASCII | Local Photo Embedding Utility

Reads a local image file (JPG/PNG/WebP) and writes a self-contained JS data-URL
module (`my-portrait.js` by default, or a custom target like `railway-portrait.js`)
so `index.html` renders directly over `file://` without browser CORS restrictions.

Usage:
    python tools/embed_photo.py path/to/photo.jpg
"""

import base64
import pathlib
import re
import sys


def main() -> int:
    if len(sys.argv) < 2:
        print("Usage: python tools/embed_photo.py <photo.jpg|photo.png> [out.js] [VAR_NAME]")
        return 1

    src = pathlib.Path(sys.argv[1])
    if not src.exists():
        print(f"Error: file not found: {src}", file=sys.stderr)
        return 1

    root = pathlib.Path(__file__).resolve().parent.parent
    out_path = pathlib.Path(sys.argv[2]) if len(sys.argv) >= 3 else root / "my-portrait.js"
    var_name = sys.argv[3] if len(sys.argv) >= 4 else "PORTRAIT_SRC"

    ext = src.suffix.lstrip(".").lower().replace("jpg", "jpeg")
    if ext not in {"jpeg", "png", "webp", "gif"}:
        ext = "jpeg"

    b64 = base64.b64encode(src.read_bytes()).decode("ascii")

    if var_name == "PORTRAIT_SRC":
        cfg_file = out_path if out_path.exists() else root / "portrait-config.js"
        settings_block = "{}"
        if cfg_file.exists():
            m = re.search(r"window\.PORTRAIT_SETTINGS\s*=\s*(\{[\s\S]*?\n\});", cfg_file.read_text(encoding="utf-8"))
            if m:
                settings_block = m.group(1)
        content = (
            "// ENMI — ASCII | Custom Embedded Portrait\n"
            f"window.PORTRAIT_SETTINGS = {settings_block};\n\n"
            f'window.PORTRAIT_SRC = "data:image/{ext};base64,{b64}";\n'
        )
    else:
        content = (
            "// ENMI — ASCII | Built-in Embedded Portrait\n"
            f'window.{var_name} = "data:image/{ext};base64,{b64}";\n'
        )

    out_path.write_text(content, encoding="utf-8")
    size_kb = round(out_path.stat().st_size / 1024)
    print(f"Wrote {out_path.name} ({size_kb} KB)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
