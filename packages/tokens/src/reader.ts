// Generated from design/tokens.reader.json by design/gen_css.py; do not edit.
// Resolved lengths in px, line heights and rail shares as ratios.
export const readerTokens = {
  "primitive": {
    "fontFamily": {
      "record": [
        "Newsreader",
        "serif"
      ],
      "reading": [
        "General Sans",
        "sans-serif"
      ],
      "ui": [
        "General Sans",
        "sans-serif"
      ],
      "mono": [
        "Geist Mono",
        "monospace"
      ],
      "hindi": [
        "Noto Serif Devanagari"
      ],
      "kannada": [
        "Noto Serif Kannada"
      ],
      "tamil": [
        "Noto Serif Tamil"
      ],
      "urdu": [
        "Noto Nastaliq Urdu"
      ]
    },
    "z": {
      "seat": 0,
      "lens-key": 1,
      "brief-layer": 1,
      "masthead": 2,
      "dock": 5,
      "toast": 6,
      "skip-link": 9
    },
    "fontSize": {
      "headline": 34,
      "reading": 17,
      "metadata": 14,
      "row": 15,
      "quote": 21
    },
    "lineHeight": {
      "heading": 1.12,
      "reading": 1.53,
      "indic": 1.62,
      "urdu": 2.15
    },
    "fontWeight": {
      "head": 500
    },
    "space": {
      "1": 4,
      "2": 8,
      "3": 12,
      "4": 16,
      "5": 20,
      "6": 28,
      "7": 40,
      "8": 48,
      "9": 72
    },
    "radius": {
      "panel": 24,
      "image": 14,
      "control": 24,
      "field": 12
    },
    "stroke": {
      "hairline": 1,
      "outline": 1,
      "focus": 2,
      "offset": 2,
      "icon": 1.8
    },
    "size": {
      "target": 44,
      "icon": 20,
      "row": 56,
      "rowInset": 9
    },
    "blur": {
      "glass": 18
    },
    "opacity": {
      "glass": 0.84
    },
    "layout": {
      "medium": 600,
      "expanded": 1024,
      "measure": 1120,
      "compactInset": 18,
      "mediumInset": 32,
      "expandedInset": 56,
      "mediumRail": 0,
      "expandedRail": 0.36
    },
    "light": {
      "bg": "#f1f5fb",
      "paper": "#ffffff",
      "ink": "#101e39",
      "secondary": "#45556d",
      "edge": "#d4ddec",
      "key": "#738099",
      "reader": "#164eba",
      "readerTint": "#e7ecf8",
      "markets": "#086748",
      "marketsTint": "#e5efec",
      "cyber": "#6e33b4",
      "cyberTint": "#f0eaf7",
      "success": "#106443",
      "warning": "#884B07",
      "danger": "#B42318"
    },
    "lightContrast": {
      "bg": "#ffffff",
      "paper": "#ffffff",
      "ink": "#000000",
      "secondary": "#000000",
      "edge": "#000000",
      "key": "#000000",
      "reader": "#00358b",
      "readerTint": "#ffffff",
      "markets": "#00452c",
      "marketsTint": "#ffffff",
      "cyber": "#460e87",
      "cyberTint": "#ffffff",
      "success": "#000000",
      "warning": "#000000",
      "danger": "#000000"
    },
    "dark": {
      "bg": "#0c1220",
      "paper": "#162238",
      "ink": "#f5f9ff",
      "secondary": "#bdcbe2",
      "edge": "#384766",
      "key": "#8494af",
      "reader": "#a9cfff",
      "readerTint": "#2c3c55",
      "markets": "#79e8b8",
      "marketsTint": "#253f4b",
      "cyber": "#d4b4ff",
      "cyberTint": "#323855",
      "success": "#84e2b5",
      "warning": "#ffd28d",
      "danger": "#F38E86"
    },
    "darkContrast": {
      "bg": "#000000",
      "paper": "#000000",
      "ink": "#ffffff",
      "secondary": "#ffffff",
      "edge": "#ffffff",
      "key": "#ffffff",
      "reader": "#d9e9ff",
      "readerTint": "#000000",
      "markets": "#bbffda",
      "marketsTint": "#000000",
      "cyber": "#ebd8ff",
      "cyberTint": "#000000",
      "success": "#ffffff",
      "warning": "#ffffff",
      "danger": "#ffffff"
    }
  },
  "semantic": {
    "role": {
      "head": 34,
      "meta": 14,
      "body": 17,
      "quote": 21,
      "row": 15
    },
    "inset": 20,
    "gap": 16,
    "section": 28,
    "unit": 8,
    "light": {
      "ground": "#f1f5fb",
      "raised": "#ffffff",
      "ink": "#101e39",
      "ink-2": "#45556d",
      "hair": "#d4ddec",
      "boundary": "#738099",
      "glass": {
        "opacity": 0.84,
        "blur": 18
      },
      "elevation": {
        "rest": "0 5px 16px -8px rgb(15 30 61 / 0.23)",
        "raised": "0 18px 32px -12px rgb(15 30 61 / 0.23)"
      },
      "lens": {
        "reader": {
          "ink": "#164eba",
          "surface": "#e7ecf8"
        },
        "markets": {
          "ink": "#086748",
          "surface": "#e5efec"
        },
        "cyber": {
          "ink": "#6e33b4",
          "surface": "#f0eaf7"
        }
      },
      "success": "#106443",
      "warning": "#884B07",
      "danger": "#B42318",
      "action": "#164eba",
      "focus": "#164eba"
    },
    "lightContrast": {
      "ground": "#ffffff",
      "raised": "#ffffff",
      "ink": "#000000",
      "ink-2": "#000000",
      "hair": "#000000",
      "boundary": "#000000",
      "glass": {
        "opacity": 1,
        "blur": 0
      },
      "elevation": {
        "rest": "none",
        "raised": "none"
      },
      "lens": {
        "reader": {
          "ink": "#00358b",
          "surface": "#ffffff"
        },
        "markets": {
          "ink": "#00452c",
          "surface": "#ffffff"
        },
        "cyber": {
          "ink": "#460e87",
          "surface": "#ffffff"
        }
      },
      "success": "#000000",
      "warning": "#000000",
      "danger": "#000000",
      "action": "#00358b",
      "focus": "#00358b"
    },
    "dark": {
      "ground": "#0c1220",
      "raised": "#162238",
      "ink": "#f5f9ff",
      "ink-2": "#bdcbe2",
      "hair": "#384766",
      "boundary": "#8494af",
      "glass": {
        "opacity": 0.84,
        "blur": 18
      },
      "elevation": {
        "rest": "0 5px 16px -8px rgb(0 0 0 / 0.46)",
        "raised": "0 18px 32px -12px rgb(0 0 0 / 0.46)"
      },
      "lens": {
        "reader": {
          "ink": "#a9cfff",
          "surface": "#2c3c55"
        },
        "markets": {
          "ink": "#79e8b8",
          "surface": "#253f4b"
        },
        "cyber": {
          "ink": "#d4b4ff",
          "surface": "#323855"
        }
      },
      "success": "#84e2b5",
      "warning": "#ffd28d",
      "danger": "#F38E86",
      "action": "#a9cfff",
      "focus": "#a9cfff"
    },
    "darkContrast": {
      "ground": "#000000",
      "raised": "#000000",
      "ink": "#ffffff",
      "ink-2": "#ffffff",
      "hair": "#ffffff",
      "boundary": "#ffffff",
      "glass": {
        "opacity": 1,
        "blur": 0
      },
      "elevation": {
        "rest": "none",
        "raised": "none"
      },
      "lens": {
        "reader": {
          "ink": "#d9e9ff",
          "surface": "#000000"
        },
        "markets": {
          "ink": "#bbffda",
          "surface": "#000000"
        },
        "cyber": {
          "ink": "#ebd8ff",
          "surface": "#000000"
        }
      },
      "success": "#ffffff",
      "warning": "#ffffff",
      "danger": "#ffffff",
      "action": "#d9e9ff",
      "focus": "#d9e9ff"
    }
  },
  "component": {
    "reading": {
      "title": 34,
      "body": 17,
      "meta": 14,
      "gap": 16,
      "inset": 20
    },
    "panel": {
      "corner": 24,
      "edge": 1
    },
    "photo": {
      "radius": 14
    },
    "control": {
      "minTarget": 44,
      "radius": 24,
      "icon": 20
    },
    "field": {
      "radius": 12
    },
    "row": {
      "headline": 15,
      "inset": 9,
      "minimum": 56
    },
    "rail": {
      "maxWidth": 1120
    }
  }
} as const;

export type ReaderTokens = typeof readerTokens;
