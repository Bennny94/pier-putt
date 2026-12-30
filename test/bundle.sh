# Rebuild vendor/three.min.js with just the parts the game uses
cd "$(dirname "$0")"; U=$(cat ../src/js/{kit,props,looks,view}.js | grep -oE "\bT\.[A-Z][A-Za-z0-9]+" | sort -u | sed 's/T\.//' | paste -sd,); echo "export {$U,REVISION} from \"three\";" > three-entry.js
npx esbuild three-entry.js --bundle --minify --format=iife --global-name=THREE --legal-comments=inline --outfile=../src/vendor/three.min.js 2>&1 | grep -iE "error|kb|warn"
