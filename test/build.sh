# claude/ is the same game for the Claude page: phones meet in the page's own room instead of on public relays
cd "$(dirname "$0")/.."; rm -rf claude; cp -r src claude; rm -f claude/vendor/mqtt*; sed -i 's/multiplayer: true/multiplayer: false/;s/room: false/room: true/;s#page: ""#page: "https://claude.ai/artifact/KXHiE9pjkioT6nPNAb4kyF"#' claude/js/config.js; sed -i "s/?v=[0-9]*//" claude/index.html
grep -E "multiplayer|room|page" claude/js/config.js; du -sh claude
