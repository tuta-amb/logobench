#!/usr/bin/env sh
set -eu
cd "$(dirname "$0")/../blood"
"${BLOOD:-blood}" build logobench.root --target wasm32-unknown --emit cdylib --release -o ../src/bin/logo-physics.wasm
chmod 644 ../src/bin/logo-physics.wasm
