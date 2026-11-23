#!/usr/bin/env python3
"""
tools/extract/test_coptic_mapper.py

Unit tests for deterministic legacy Coptic font conversion.
"""

import unittest
from tools.extract.coptic_mapper import convert_coptic_text

class TestCopticMapper(unittest.TestCase):
    def test_tenousht(self):
        raw = "Tenouwst `m`Viwt `nte pi`ouwini @ nem Pefsyri `mmonogenyc"
        converted, unmapped = convert_coptic_text(raw, "CS New Athanasius")
        self.assertEqual(unmapped, [])
        self.assertIn("Ⲧⲉⲛⲟⲩⲱϣⲧ", converted)
        self.assertIn("Ⲡⲉϥϣⲏⲣⲓ", converted)
        self.assertIn("ⲙ̀ⲙⲟⲛⲟⲅⲉⲛⲏⲥ", converted)

    def test_chere_maria(self):
        raw = "<ere Maria ]ourw ]bw@ `n`aloli `n`at`erqellw"
        converted, unmapped = convert_coptic_text(raw, "CS New Athanasius")
        self.assertEqual(unmapped, [])
        self.assertIn("Ⲭⲉⲣⲉ", converted) # < -> Ⲭ
        self.assertIn("Ⲙⲁⲣⲓⲁ", converted)
        self.assertIn("ϯⲟⲩⲣⲱ", converted) # ] -> Ϯ/ϯ
        self.assertIn("ϯⲃⲱ", converted)

    def test_afchisarx(self):
        raw = "af[icarx qen ]par;enoc"
        converted, unmapped = convert_coptic_text(raw, "CS New Athanasius")
        self.assertEqual(unmapped, [])
        self.assertIn("ⲁϥϭⲓⲥⲁⲣⲝ", converted) # [ -> ϭ
        self.assertIn("ϧⲉⲛ", converted) # q -> ϧ
        self.assertIn("ϯⲡⲁⲣⲑⲉⲛⲟⲥ", converted) # ; -> ⲑ

    def test_jenkim_ordering(self):
        raw = "`ebol `mmon"
        converted, unmapped = convert_coptic_text(raw, "CS New Athanasius")
        self.assertEqual(unmapped, [])
        # Combining grave should follow the base vowel/consonant
        self.assertEqual(converted, "ⲉ̀ⲃⲟⲗ ⲙ̀ⲙⲟⲛ")

    def test_unknown_glyph_flagging(self):
        raw = "A\x01B"
        converted, unmapped = convert_coptic_text(raw, "CS New Athanasius")
        self.assertIn("[UNMAPPED:0x01]", converted)
        self.assertIn("\x01", unmapped)

if __name__ == "__main__":
    unittest.main()
