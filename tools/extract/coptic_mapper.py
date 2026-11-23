#!/usr/bin/env python3
"""
tools/extract/coptic_mapper.py

Deterministic converter for legacy Coptic fonts to standard Coptic Unicode.
Supports:
  - CS Avva Shenouda
  - CS New Athanasius
  - Abraam
  - Athanasius
  - Avva Marcos / Avva_Marcos
  - Avva_Shenouda
"""

import unicodedata
from typing import Tuple, List, Dict

# Standard CS (Coptic Standard) font mapping to Unicode Coptic
# Based on Coptic Society standard layout:
CS_MAP = {
    # Uppercase
    'A': '\u2C80', # Ⲁ
    'B': '\u2C82', # Ⲃ
    'G': '\u2C84', # Ⲅ
    'D': '\u2C86', # Ⲇ
    'E': '\u2C88', # Ⲉ
    'Z': '\u2C8C', # Ⲍ
    'Y': '\u2C8E', # Ⲏ
    ':': '\u2C90', # Ⲑ (Thethe capital)
    ';': '\u2C91', # ⲑ (Thethe small)
    'I': '\u2C92', # Ⲓ
    'K': '\u2C94', # Ⲕ
    'L': '\u2C96', # Ⲗ
    'M': '\u2C98', # Ⲙ
    'N': '\u2C9A', # Ⲛ
    'X': '\u2C9C', # Ⲝ
    'O': '\u2C9E', # Ⲟ
    'P': '\u2CA0', # Ⲡ
    'R': '\u2CA2', # Ⲣ
    'C': '\u2CA4', # Ⲥ
    'T': '\u2CA6', # Ⲧ
    'U': '\u2CA8', # Ⲩ
    'V': '\u2CAA', # Ⲫ
    '<': '\u2CAC', # Ⲭ (Khi capital)
    'Q': '\u03E6', # Ϧ (Khai capital)
    'W': '\u2CB0', # Ⲱ
    'S': '\u03E2', # Ϣ (Shai capital)
    'F': '\u03E4', # Ϥ (Fai capital)
    'H': '\u03E8', # Ϩ (Hori capital)
    'J': '\u03EA', # Ϫ (Janjia capital)
    '{': '\u03EC', # Ϭ (Tshai capital)
    '}': '\u03EE', # Ϯ (Ti capital)

    # Lowercase
    'a': '\u2C81', # ⲁ
    'b': '\u2C83', # ⲃ
    'g': '\u2C85', # ⲅ
    'd': '\u2C87', # ⲇ
    'e': '\u2C89', # ⲉ
    'z': '\u2C8D', # ⲍ
    'y': '\u2C8F', # ⲏ
    'i': '\u2C93', # ⲓ
    'k': '\u2C95', # ⲕ
    'l': '\u2C97', # ⲗ
    'm': '\u2C99', # ⲙ
    'n': '\u2C9B', # ⲛ
    'x': '\u2C9D', # ⲝ
    'o': '\u2C9F', # ⲟ
    'p': '\u2CA1', # ⲡ
    'r': '\u2CA3', # ⲣ
    'c': '\u2CA5', # ⲥ
    't': '\u2CA7', # ⲧ
    'u': '\u2CA9', # ⲩ
    'v': '\u2CAB', # ⲫ
    'q': '\u03E7', # ϧ (Khai small)
    ',': '\u03E7', # ϧ (Khai small alternate)
    'w': '\u2CB1', # ⲱ
    's': '\u03E3', # ϣ (Shai small)
    'f': '\u03E5', # ϥ (Fai small)
    'h': '\u03E9', # ϩ (Hori small)
    'j': '\u03EB', # ϫ (Janjia small)
    '[': '\u03ED', # ϭ (Tshai small)
    ']': '\u03EF', # ϯ (Ti small)

    # Diacritics and punctuation
    '`': '\u0300', # Combining grave accent (Jenkim)
    '_': '\u0300', # Combining Jenkim alternate
    '=': '\u0305', # Combining overline
    '@': ':',      # Colon
    '>': ':',      # Colon / stop
    '<': '\u2CAC', # Khi capital
    '.': '.',
    ',': ',',
    ':': ':',
    ';': ';',
    '!': '!',
    '?': '?',
    '"': '"',
    "'": "'",
    '‘': "'",
    '’': "'",
    '(': '(',
    ')': ')',
    '[': '(',
    ']': ')',
    '{': '(',
    '}': ')',
    '-': '-',
    '/': '/',
    '\\': 'ϧ',
    '&': '&',
    '|': '|',
    '~': '\u271D', # Cross / section mark
    '^': '^',
    '،': '،',
    ' ': ' ',
    '\n': '\n',
    '\r': '',
    '\t': ' ',
    '+': '\u271D', # Latin cross / cross symbol
    '$': '\u271D', # Cross symbol
    '0': '0',
    '1': '1',
    '2': '2',
    '3': '3',
    '4': '4',
    '5': '5',
    '6': '6',
    '7': '7',
    '8': '8',
    '9': '9',
}

# Abraam font mapping
ABRAAM_MAP = {
    'A': '\u2C80', # Ⲁ
    'B': '\u2C82', # Ⲃ
    'G': '\u2C84', # Ⲅ
    'D': '\u2C86', # Ⲇ
    'E': '\u2C88', # Ⲉ
    'Z': '\u2C8A', # Ⲋ
    'H': '\u2C8C', # Ⲏ (Eta capital in Greek/Abraam)
    'Y': '\u2C8C', # Ⲏ
    'I': '\u2C92', # Ⲓ
    'K': '\u2C94', # Ⲕ
    'L': '\u2C96', # Ⲗ
    'M': '\u2C98', # Ⲙ
    'N': '\u2C9A', # Ⲛ
    'X': '\u2C9C', # Ⲝ
    'O': '\u2C9E', # Ⲟ
    'P': '\u2CA0', # Ⲡ
    'R': '\u2CA2', # Ⲣ
    'S': '\u2CA4', # Ⲥ (Sima capital)
    'T': '\u2CA6', # Ⲧ
    'U': '\u2CA8', # Ⲩ
    'V': '\u2CAA', # Ⲫ
    'W': '\u2CB0', # Ⲱ

    'a': '\u2C81', # ⲁ
    'b': '\u2C83', # ⲃ
    'g': '\u2C85', # ⲅ
    'd': '\u2C87', # ⲇ
    'e': '\u2C89', # ⲉ
    'z': '\u2C8B', # ⲋ
    'h': '\u2C8D', # ⲏ (Eta small in Abraam)
    'y': '\u2C8D', # ⲏ
    'i': '\u2C93', # ⲓ
    'k': '\u2C95', # ⲕ
    'l': '\u2C97', # ⲗ
    'm': '\u2C99', # ⲙ
    'n': '\u2C9B', # ⲛ
    'x': '\u2C9D', # ⲝ
    'o': '\u2C9F', # ⲟ
    'p': '\u2CA1', # ⲡ
    'r': '\u2CA3', # ⲣ
    's': '\u2CA5', # ⲥ
    't': '\u2CA7', # ⲧ
    'u': '\u2CA9', # ⲩ
    'v': '\u2CAB', # ⲫ
    'w': '\u2CB1', # ⲱ

    # Demotic
    'c': '\u03E3', # ϣ
    'C': '\u03E2', # Ϣ
    'f': '\u03E5', # ϥ
    'F': '\u03E4', # Ϥ
    'q': '\u03E7', # ϧ
    'Q': '\u03E6', # Ϧ
    'j': '\u03EB', # ϫ
    'J': '\u03EA', # Ϫ
    '[': '\u03ED', # ϭ
    '{': '\u03EC', # Ϭ
    ']': '\u03EF', # ϯ
    '}': '\u03EE', # Ϯ

    # Diacritics
    '`': '\u0300', # Jenkim
    '_': '\u0300', # Jenkim alternate
    '=': '\u0305', # Overline
    '@': ':',
    '>': ':',
    '.': '.',
    ',': ',',
    ':': ':',
    ';': ';',
    '!': '!',
    '?': '?',
    '"': '"',
    "'": "'",
    '‘': "'",
    '’': "'",
    '(': '(',
    ')': ')',
    '-': '-',
    '/': '/',
    '\\': 'ϧ',
    '&': '&',
    '|': '|',
    '~': '\u271D',
    '^': '^',
    '،': '،',
    ' ': ' ',
    '\n': '\n',
    '\r': '',
    '+': '\u271D',
    '$': '\u271D',
    '0': '0',
    '1': '1',
    '2': '2',
    '3': '3',
    '4': '4',
    '5': '5',
    '6': '6',
    '7': '7',
    '8': '8',
    '9': '9',
}

# Avva Marcos drop-cap and initial font mapping
AVVA_MARCOS_MAP = dict(CS_MAP)
AVVA_MARCOS_MAP.update({
    'A': '\u2C80', # Ⲁ
    'B': '\u2C82', # Ⲃ
    'G': '\u2C84', # Ⲅ
    'D': '\u2C86', # Ⲇ
    'E': '\u2C88', # Ⲉ
    'Z': '\u2C8A', # Ⲋ
    'Y': '\u2C8C', # Ⲏ
    'I': '\u2C92', # Ⲓ
    'K': '\u2C94', # Ⲕ
    'L': '\u2C96', # Ⲗ
    'M': '\u2C98', # Ⲙ
    'N': '\u2C9A', # Ⲛ
    'X': '\u2C9C', # Ⲝ
    'O': '\u2C9E', # Ⲟ
    'P': '\u2CA0', # Ⲡ
    'R': '\u2CA2', # Ⲣ
    'C': '\u2CA4', # Ⲥ
    'T': '\u2CA6', # Ⲧ
    'U': '\u2CA8', # Ⲩ
    'V': '\u2CAA', # Ⲫ
    'W': '\u2CB0', # Ⲱ
    'S': '\u03E2', # Ϣ
    'F': '\u03E4', # Ϥ
    'H': '\u03E8', # Ϩ
    'J': '\u03EA', # Ϫ
})

FONT_MAPS = {
    'cs avva shenouda': CS_MAP,
    'cs new athanasius': CS_MAP,
    'abraam': ABRAAM_MAP,
    'athanasius': CS_MAP,
    'avva_shenouda': CS_MAP,
    'avva marcos': AVVA_MARCOS_MAP,
    'avva marcos normal': AVVA_MARCOS_MAP,
    'avva_marcos': AVVA_MARCOS_MAP,
}

def get_mapping_for_font(font_name: str) -> Dict[str, str]:
    fn_lower = font_name.strip().lower()
    for key, mapper in FONT_MAPS.items():
        if key in fn_lower:
            return mapper
    return CS_MAP

def convert_coptic_text(text: str, font_name: str) -> Tuple[str, List[str]]:
    """
    Converts legacy Coptic font text to Unicode Coptic.
    Returns (converted_text, unmapped_chars).
    """
    if not text:
        return "", []

    mapper = get_mapping_for_font(font_name)
    out_chars = []
    unmapped = []

    i = 0
    while i < len(text):
        ch = text[i]

        # Handle Jenkim prefix: In legacy Coptic fonts, ` is typed BEFORE the letter
        # In Unicode, combining characters follow the base letter.
        if ch == '`' and i + 1 < len(text) and text[i+1] != ' ':
            next_ch = text[i+1]
            mapped_next = mapper.get(next_ch)
            if mapped_next:
                # Output base letter first, then combining grave
                out_chars.append(mapped_next)
                out_chars.append('\u0300')
                i += 2
                continue
            else:
                out_chars.append(f"[UNMAPPED:0x{ord(next_ch):02X}]")
                unmapped.append(next_ch)
                i += 2
                continue

        # Regular mapping
        if ch in mapper:
            out_chars.append(mapper[ch])
        elif ch in ['\n', '\r', '\t', ' ']:
            out_chars.append(ch)
        elif ord(ch) < 128:
            # Unmapped ASCII
            out_chars.append(f"[UNMAPPED:0x{ord(ch):02X}]")
            unmapped.append(ch)
        else:
            # Preserved non-ASCII (might already be Unicode or Arabic)
            out_chars.append(ch)

        i += 1

    return "".join(out_chars), unmapped

if __name__ == "__main__":
    test_str = "Tenouwst `m`Viwt `nte pi`ouwini @ nem Pefsyri `mmonogenyc"
    res, unmapped = convert_coptic_text(test_str, "CS New Athanasius")
    print("Original:", test_str)
    print("Converted:", res)
    print("Unmapped:", unmapped)
