#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if [[ "$(uname -sm)" != "Darwin arm64" ]]; then
  echo '只提供 Apple 芯片 Mac 的本机编译候选。'
  exit 1
fi
major="$(sw_vers -productVersion | cut -d. -f1)"
if (( major < 14 )); then
  echo '需要 macOS 14 或更新版本。'
  exit 1
fi
if ! command -v node >/dev/null || ! node -e 'process.exit(Number(process.versions.node.split(".")[0]) < 22 ? 1 : 0)'; then
  echo '需要免费的 Node.js 22 或更新版本，请安装后再运行。'
  exit 1
fi
if ! xcrun --find swiftc >/dev/null 2>&1; then
  echo '需要免费的 Apple Command Line Tools。可在终端运行 xcode-select --install。'
  exit 1
fi

build="$PWD/.build"
app="$build/AirPodsBridge.app"
binary="$app/Contents/MacOS/AirPodsBridge"
if [[ ! -x "$binary" || source/Bridge.swift -nt "$binary" || source/Info.plist -nt "$binary" ]]; then
  mkdir -p "$app/Contents/MacOS"
  cp source/Info.plist "$app/Contents/Info.plist"
  xcrun swiftc -module-cache-path "$build/module-cache" source/Bridge.swift \
    -O -target arm64-apple-macos14.0 -framework Cocoa -framework CoreMotion -framework Network \
    -o "$binary"
  codesign --force --sign - "$app"
fi
codesign --verify --strict "$app"
WS_NO_BUFFER_UTIL=1 WS_NO_UTF_8_VALIDATE=1 node server.mjs "$app"
