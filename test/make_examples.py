"""Redline Ink: examples.js, D.O.P.E.'s shipped dashboards as examples in the Templates sheet (2026-11-26; the user: "could you also
include all the current dashboards as examples?").

Reads every dashboard file (*.json, format "dope-dashboard") from D.O.P.E.'s dashboards folder and writes them, unchanged, into
examples.js as window.RedlineExamples.LIST. Run it again whenever D.O.P.E.'s dashboards change:

    python -I test\\make_examples.py [path to D.O.P.E.'s red4ext\\plugins\\DopeLab\\dashboards]
"""
import glob
import json
import os
import sys

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEFAULT = os.path.join(os.path.dirname(HERE), 'DOPE', 'red4ext', 'plugins', 'DopeLab', 'dashboards')
FONT_NAMES = {'raj': 'Rajdhani', 'digital': 'Digital', 'orbitron': 'Orbitron', 'blender': 'Blender', 'industry': 'Industry',
              'arame': 'Arame', 'arial': 'Arial'}


def main():
    folder = sys.argv[1] if len(sys.argv) > 1 else DEFAULT
    out = []
    for path in sorted(glob.glob(os.path.join(folder, '*.json'))):
        name = os.path.splitext(os.path.basename(path))[0]
        if 'example' in name.lower():
            continue  # D.O.P.E.'s own "(example)" files are never installed (install skips them)
        design = json.load(open(path, encoding='utf-8'))
        if design.get('format') != 'dope-dashboard' or not isinstance(design.get('elements'), list):
            continue
        fonts = {}
        for el in design['elements']:
            if el.get('font'):
                fonts[el['font']] = fonts.get(el['font'], 0) + 1
        font = max(fonts, key=fonts.get) if fonts else 'raj'
        key = 'dope-' + ''.join(c.lower() if c.isalnum() else '-' for c in name).strip('-')
        out.append({'key': key, 'name': design.get('name') or name, 'file': os.path.basename(path),
                    'font': FONT_NAMES.get(font, font), 'design': design})
    body = json.dumps(out, indent=1, ensure_ascii=False)
    text = ('// Redline Ink: D.O.P.E.\'s shipped dashboards, as examples (made by test/make_examples.py; do not edit by hand).\n'
            'window.RedlineExamples = { LIST: ' + body + ' };\n')
    open(os.path.join(HERE, 'examples.js'), 'w', encoding='utf-8', newline='\n').write(text)
    print('%d dashboards -> examples.js: %s' % (len(out), ', '.join(e['name'] for e in out)))


if __name__ == '__main__':
    main()
