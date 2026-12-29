"""Bringt einen eingefügten .p8-Schlüssel in saubere PEM-Form (stdin -> stdout).

Beim Einfügen in Webformulare gehen oft Zeilenumbrüche verloren oder die BEGIN/END-Zeilen fehlen.
"""
import re
import sys

text = sys.stdin.read().replace("\\n", "\n").replace("\\r", "")
text = re.sub(r"-+\s*(BEGIN|END)[A-Z ]*-+", "", text)
kern = re.sub(r"[^A-Za-z0-9+/=]", "", text)
print("-----BEGIN PRIVATE KEY-----")
for i in range(0, len(kern), 64):
    print(kern[i:i + 64])
print("-----END PRIVATE KEY-----")
