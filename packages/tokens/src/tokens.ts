// Design System v3 tokens, resolved — generated from design/tokens.v3.json by design/gen_css.py; do not edit.
// Lengths are px at a 16 px root, times are ms. Dark is semantic.dark, light is semantic.light.
export const tokens = {
  "primitive": {
    "neutral": {
      "0": "#000000",
      "1": "#0B0A09",
      "2": "#161513",
      "3": "#171614",
      "4": "#1E1C1A",
      "5": "#4A4741",
      "6": "#56534D",
      "7": "#67645E",
      "8": "#8F8B84",
      "9": "#ADA8A0",
      "10": "#CBC6BE",
      "11": "#EEEBE5",
      "12": "#F3F2EF",
      "13": "#FBFAF8",
      "14": "#FFFFFF"
    },
    "lens": {
      "dark": {
        "health": {
          "hue": "#FFC7DA",
          "rim": "#FFE2EB"
        },
        "policy": {
          "hue": "#DF8A3B",
          "rim": "#F3BB8E"
        },
        "markets": {
          "hue": "#67D98C",
          "rim": "#B4F3C8"
        },
        "slot-5": {
          "hue": "#36EDF7",
          "rim": "#9DF9FF"
        },
        "slot-6": {
          "hue": "#389EE3",
          "rim": "#8FC9F6"
        },
        "cyber": {
          "hue": "#C7B1FA",
          "rim": "#E0D4FF"
        }
      },
      "light": {
        "health": {
          "hue": "#BA2B71",
          "rim": "#D63D85",
          "on": "#95225A"
        },
        "policy": {
          "hue": "#6F3B00",
          "rim": "#914F01"
        },
        "markets": {
          "hue": "#007A19",
          "rim": "#00921C",
          "on": "#005F13"
        },
        "slot-5": {
          "hue": "#00565A",
          "rim": "#006F75"
        },
        "slot-6": {
          "hue": "#016BA4",
          "rim": "#0181C6",
          "on": "#015683"
        },
        "cyber": {
          "hue": "#7444B8",
          "rim": "#7D4DBE",
          "on": "#643A9E"
        }
      },
      "shape": {
        "markets": "circle",
        "cyber": "square",
        "health": "diamond",
        "policy": "hexagon",
        "reader": "none",
        "slot-5": "rect-portrait",
        "slot-6": "rect-landscape"
      }
    },
    "fontSize": {
      "1": 13,
      "2": 15,
      "3": 16,
      "4": 19,
      "5": 23,
      "6": 28,
      "7": 35,
      "8": 44,
      "9": 58,
      "hero": 120,
      "hero-bare": 184,
      "hero-d": 176
    },
    "fontFamily": {
      "record": [
        "Newsreader",
        "Noto Serif Devanagari",
        "Noto Serif Kannada",
        "Noto Serif Tamil",
        "Noto Serif Telugu",
        "Noto Serif Bengali",
        "Noto Serif Gujarati",
        "Noto Serif Gurmukhi",
        "Noto Serif Malayalam",
        "Noto Serif Oriya",
        "Noto Nastaliq Urdu",
        "Georgia",
        "serif"
      ],
      "text": [
        "Anek Latin",
        "Anek Devanagari",
        "Anek Kannada",
        "Anek Tamil",
        "Anek Telugu",
        "Anek Bangla",
        "Anek Gujarati",
        "Anek Gurmukhi",
        "Anek Malayalam",
        "Anek Odia",
        "Noto Nastaliq Urdu",
        "sans-serif"
      ],
      "mono": [
        "Geist Mono",
        "ui-monospace",
        "Menlo",
        "monospace"
      ],
      "mono-urdu": [
        "Geist Mono",
        "Noto Nastaliq Urdu",
        "serif"
      ]
    },
    "lineHeight": {
      "latin-page": 1.55,
      "latin-body": 1.65,
      "latin-meta": 1.45,
      "indic": 1.6,
      "urdu": 1.9,
      "latin": "initial",
      "indic-head": 1.42,
      "indic-head-desktop": 1.35,
      "indic-row": 1.55,
      "urdu-head": 2.2,
      "urdu-quote": 2.3,
      "urdu-report": 2.35,
      "urdu-head-desktop": 2
    },
    "fontWeight": {
      "light": 300,
      "text": 400,
      "mid": 500,
      "strong": 600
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
      "record": 2,
      "toast": 12,
      "sheet": 16,
      "control": 22,
      "seat": 23,
      "bar": 28,
      "field": 24,
      "ring": 6
    },
    "stroke": {
      "hairline": 1,
      "rule": 2,
      "outline": 1.5,
      "ring": 2,
      "ring-offset": 2,
      "ring-halo": 1,
      "underline": 1,
      "underline-offset": "0.2em",
      "icon": 1.75
    },
    "size": {
      "target": 44,
      "icon": 20,
      "icon-small": 16
    },
    "blur": {
      "glass": 12
    },
    "duration": {
      "press": 120,
      "seat": 380,
      "magnify": 300,
      "hue": 200,
      "squash": 90,
      "scope": 260,
      "lens-read": 300,
      "ink": 420,
      "diffuse": 560,
      "sheet": 320,
      "toast-in": 400,
      "toast-out": 200,
      "fade": 160,
      "step": 240,
      "sheet-out": 240,
      "fade-out": 110,
      "busy": 2400,
      "hold": 1500,
      "toast": 5000,
      "press-min": 100
    },
    "easing": {
      "out": [
        0.23,
        1,
        0.32,
        1
      ],
      "drawer": [
        0.32,
        0.72,
        0,
        1
      ],
      "diffuse": [
        0.25,
        0.6,
        0.2,
        1
      ],
      "seat": [
        0.3,
        1.1,
        0.4,
        1
      ],
      "hue": [
        0,
        0,
        0.58,
        1
      ],
      "magnify": [
        0.34,
        1.3,
        0.5,
        1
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
    }
  },
  "semantic": {
    "role": {
      "mono-min": 13,
      "mono": 13,
      "meta": 13,
      "small": 15,
      "ui": 15,
      "body": 16,
      "src": 16,
      "brief": 19,
      "row": 19,
      "quote": 23,
      "row-n": 35,
      "head-rec": 35,
      "head": 35,
      "head-bare": 35,
      "fig": 120,
      "fig-bare": 184,
      "quote-d": 23,
      "head-d": 58,
      "fig-d": 176
    },
    "dark": {
      "ground": "#0B0A09",
      "raised": "#171614",
      "raised-2": "#1E1C1A",
      "ink": "#EEEBE5",
      "ink-2": "#ADA8A0",
      "ink-3": "#8F8B84",
      "hair": "#EEEBE51F",
      "scrim": "#000000A8",
      "img": "brightness(0.86) saturate(0.92)",
      "focus": "#EEEBE5",
      "lens": {
        "health": {
          "hue": "#FFC7DA",
          "rim": "#FFE2EB",
          "on": "#FFE2EB"
        },
        "policy": {
          "hue": "#DF8A3B",
          "rim": "#F3BB8E",
          "on": "#F3BB8E"
        },
        "markets": {
          "hue": "#67D98C",
          "rim": "#B4F3C8",
          "on": "#B4F3C8"
        },
        "slot-5": {
          "hue": "#36EDF7",
          "rim": "#9DF9FF",
          "on": "#9DF9FF"
        },
        "slot-6": {
          "hue": "#389EE3",
          "rim": "#8FC9F6",
          "on": "#8FC9F6"
        },
        "cyber": {
          "hue": "#C7B1FA",
          "rim": "#E0D4FF",
          "on": "#E0D4FF"
        }
      },
      "clear": {
        "rim": "#FFFFFF9E",
        "fill": "#FFFFFF"
      },
      "alpha": {
        "pane": 0.38,
        "clear": 0.1,
        "highlight": 0.6
      },
      "glass": {
        "fill": "#181614B8",
        "solid": "#1E1C1A",
        "rim": "#FFFFFF1C",
        "top": "#FFFFFF29",
        "sheen": "#FFFFFF0B",
        "surface": "#1E1C1ADB",
        "lip-top": "#1E1C1ADB"
      },
      "lip-stop": "0%",
      "glass-tone": "brightness(0.55)",
      "on-glass": "#EEEBE5",
      "on-glass-2": "#CBC6BE",
      "drop": {
        "color": "#00000080",
        "offsetX": 0,
        "offsetY": 12,
        "blur": 28,
        "spread": 0
      },
      "flood-reader": "11%",
      "flood-hover": "11%",
      "flood-press": "18%",
      "rim-lo": "64%",
      "seat": {
        "shade": "#0000006B",
        "contact": "#00000099",
        "base": "#FFFFFF08",
        "spec": "#FFFFFF"
      }
    },
    "light": {
      "ground": "#F3F2EF",
      "raised": "#FBFAF8",
      "raised-2": "#FFFFFF",
      "ink": "#161513",
      "ink-2": "#56534D",
      "ink-3": "#67645E",
      "hair": "#1615131F",
      "scrim": "#1615136E",
      "img": "saturate(0.96)",
      "focus": "#161513",
      "lens": {
        "health": {
          "hue": "#BA2B71",
          "rim": "#D63D85",
          "on": "#95225A"
        },
        "policy": {
          "hue": "#6F3B00",
          "rim": "#914F01",
          "on": "#6F3B00"
        },
        "markets": {
          "hue": "#007A19",
          "rim": "#00921C",
          "on": "#005F13"
        },
        "slot-5": {
          "hue": "#00565A",
          "rim": "#006F75",
          "on": "#00565A"
        },
        "slot-6": {
          "hue": "#016BA4",
          "rim": "#0181C6",
          "on": "#015683"
        },
        "cyber": {
          "hue": "#7444B8",
          "rim": "#7D4DBE",
          "on": "#643A9E"
        }
      },
      "clear": {
        "rim": "#16151380",
        "fill": "#000000"
      },
      "alpha": {
        "pane": 0.2,
        "clear": 0.05,
        "highlight": 0.85
      },
      "glass": {
        "fill": "#FBFAF8B8",
        "solid": "#FFFFFF",
        "rim": "#1615131A",
        "top": "#FFFFFFE6",
        "sheen": "#FFFFFF0B",
        "surface": "#FFFFFFD6",
        "lip-top": "#FFFFFF99"
      },
      "lip-stop": "70%",
      "glass-tone": "contrast(0.4) brightness(1.6)",
      "on-glass": "#161513",
      "on-glass-2": "#4A4741",
      "drop": {
        "color": "#1615131F",
        "offsetX": 0,
        "offsetY": 10,
        "blur": 24,
        "spread": 0
      },
      "flood-reader": "7%",
      "flood-hover": "7%",
      "flood-press": "12%",
      "rim-lo": "62%",
      "seat": {
        "shade": "#28221C17",
        "contact": "#1615134D",
        "base": "#FFFFFF00",
        "spec": "#FFFFFF"
      }
    }
  },
  "component": {
    "shell": {
      "gutter": 20,
      "page-x": 72,
      "masthead-height": 48,
      "masthead-height-desktop": 88,
      "topbar-padding": 12,
      "column": 680,
      "search-column": 760,
      "rail": 264,
      "detail": 400,
      "margin-medium": 40,
      "masthead-height-medium": 56,
      "max-width": 1600,
      "breakpoint": {
        "medium": 600,
        "expanded": 1024,
        "large": 1280,
        "xlarge": 1536,
        "two-track": 760
      }
    },
    "bar": {
      "radius": 28,
      "padding": 5,
      "max-width-desktop": 404,
      "blur": 12,
      "saturate": 1.5
    },
    "lens-key": {
      "width": 112,
      "height": 46,
      "gap": 10,
      "radius": 23,
      "pressed-pane-scale": 0.9
    },
    "pane": {
      "size": 22,
      "size-small": 14,
      "size-brief": 18,
      "rim-opacity": 0.85,
      "magnify": 1.12,
      "chosen-fill-rise": 0.12,
      "hover-fill-rise": 0.1
    },
    "seat": {
      "radius": 23,
      "rim-width": 1.25,
      "travel": {
        "duration": 380,
        "delay": 0,
        "timingFunction": [
          0.3,
          1.1,
          0.4,
          1
        ]
      },
      "magnify": {
        "duration": 300,
        "delay": 0,
        "timingFunction": [
          0.34,
          1.3,
          0.5,
          1
        ]
      },
      "squash": "1.04 0.9",
      "control-rim-width": 2,
      "entry-scale": 0.92,
      "busy-reach": "88%",
      "rim-hover": "100%",
      "lag": 0.35
    },
    "row": {
      "figure-column": 64,
      "figure-size": 35
    },
    "cover": {
      "text-width": 620,
      "photo-height": 248,
      "photo-height-desktop": 540,
      "photo-height-pane": 280,
      "photo-height-medium": 360,
      "dissolve": "linear-gradient(to bottom, transparent 0, #000 16%, #000 40%, rgb(0 0 0 / 0.6) 54%, rgb(0 0 0 / 0.2) 66%, transparent 76%)",
      "dissolve-desktop": "linear-gradient(to right, transparent 0, rgb(0 0 0 / 0.3) 16%, rgb(0 0 0 / 0.78) 36%, #000 56%), linear-gradient(to bottom, rgb(0 0 0 / 0.5) 0, #000 18%, #000 40%, rgb(0 0 0 / 0.45) 55%, rgb(0 0 0 / 0.12) 66%, transparent 74%)",
      "dissolve-desktop-rtl": "linear-gradient(to left, transparent 0, rgb(0 0 0 / 0.3) 16%, rgb(0 0 0 / 0.78) 36%, #000 56%), linear-gradient(to bottom, rgb(0 0 0 / 0.5) 0, #000 18%, #000 40%, rgb(0 0 0 / 0.45) 55%, rgb(0 0 0 / 0.12) 66%, transparent 74%)",
      "dissolve-under-masthead": "linear-gradient(to bottom, rgb(0 0 0 / 0.25) 0, rgb(0 0 0 / 0.25) var(--mast-h-d), #000 calc(var(--mast-h-d) + 100px))",
      "dissolve-pane": "linear-gradient(to bottom, #000 0, #000 40%, rgb(0 0 0 / 0.6) 56%, rgb(0 0 0 / 0.2) 68%, transparent 79%)"
    },
    "photo": {
      "band-height": 240,
      "band-min-height-desktop": 360,
      "dissolve-band": "linear-gradient(to bottom, transparent 0, #000 22%, #000 58%, rgb(0 0 0 / 0.4) 80%, transparent)",
      "dissolve-band-desktop": "linear-gradient(to right, transparent 0, #000 34%), linear-gradient(to bottom, transparent 0, #000 16%, #000 56%, rgb(0 0 0 / 0.3) 80%, transparent)",
      "dissolve-band-desktop-rtl": "linear-gradient(to left, transparent 0, #000 34%), linear-gradient(to bottom, transparent 0, #000 16%, #000 56%, rgb(0 0 0 / 0.3) 80%, transparent)"
    },
    "state": {
      "ring": 10
    },
    "brief": {
      "diffuse-edge": 72
    },
    "reports": {
      "time-gutter": 52
    },
    "timeline": {
      "day-gutter": 136,
      "node-size": 11,
      "node-offset": "calc(-1 * var(--s-5) - 6px)"
    },
    "press": {
      "scale": 0.97,
      "row-flood": "6%",
      "main-hover": "86%",
      "main-pressed": "74%",
      "knob-squash": "1.12 0.9"
    },
    "sheet": {
      "width": 520,
      "anchor-width": 360,
      "anchor-from": 0.97,
      "anchor-shift": 4,
      "lip-height": 64,
      "max-height": "86dvh",
      "max-height-centred-cap": "80dvh",
      "max-height-centred": 720,
      "shift": "100%"
    },
    "settings": {
      "row": 12,
      "group": 40
    },
    "clip": {
      "transcript-max": 150
    },
    "card": {
      "pad": 64,
      "label": 44,
      "head": 88,
      "head-min": 40,
      "mark": 36,
      "tall": 1.4,
      "ig-top": 250,
      "ig-foot": 340
    },
    "toast": {
      "width": 420,
      "shift": 12
    }
  }
} as const;

export type Tokens = typeof tokens;
