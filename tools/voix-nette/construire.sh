#!/bin/sh
# clang, wasm-ld et python3 (numpy) suffisent. Produit dist/assets/voix-nette.bin : taille du moteur, moteur, poids.
# ./construire.sh [dossier des trois .onnx de DeepFilterNet3] : refait aussi poids.bin.
set -e
cd "$(dirname "$0")"
clang --target=wasm32 -O3 -msimd128 -mbulk-memory -ffast-math -fno-builtin-memset -fno-builtin-memcpy -nostdlib -Wl,--no-entry -Wl,--strip-all -Wl,-z,stack-size=65536 -o /tmp/voix-nette.wasm moteur.c
[ -z "$1" ] || python3 poids.py "$1" poids.bin
python3 - <<'FIN'
import struct
m = open('/tmp/voix-nette.wasm', 'rb').read(); p = open('poids.bin', 'rb').read()
open('../../dist/assets/voix-nette.bin', 'wb').write(struct.pack('<I', len(m)) + m + p)
print(len(m), '+', len(p), 'octets')
FIN
