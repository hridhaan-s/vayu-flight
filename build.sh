set -e
node_modules/.bin/esbuild src/world/city.worker.js --bundle --minify --format=iife --log-level=warning --outfile=build/city.worker.txt
node_modules/.bin/esbuild main.js --bundle --minify --loader:.txt=text --outfile=game.js
node standalone.mjs "${1:-build/dev.html}"
node tools/voice-pack.mjs "$(dirname "${1:-build/dev.html}")/voice.pack"
