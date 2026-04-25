#!/bin/sh
# zed-models-sync installer for macOS and Linux (incl. NixOS, Alpine, glibc-Linux).
# Usage:
#   curl -fsSL https://raw.githubusercontent.com/sash0l/zed-models-sync/main/install.sh | sh
#
# Optional env vars:
#   ZMS_INSTALL_DIR   target dir (default: $HOME/.local/bin)
#   ZMS_VERSION       release tag (default: latest). Example: v0.1.0
set -eu

REPO="sash0l/zed-models-sync"
INSTALL_DIR="${ZMS_INSTALL_DIR:-$HOME/.local/bin}"
VERSION="${ZMS_VERSION:-latest}"

OS="$(uname -s)"
ARCH="$(uname -m)"

case "$OS" in
  Darwin)
    case "$ARCH" in
      arm64)  TARGET="darwin-arm64" ;;
      x86_64) TARGET="darwin-x64" ;;
      *) echo "error: unsupported macOS arch: $ARCH" >&2; exit 1 ;;
    esac
    ;;
  Linux)
    if [ "$ARCH" != "x86_64" ]; then
      echo "error: unsupported Linux arch: $ARCH (only x86_64 is built)" >&2
      exit 1
    fi
    if [ -f /etc/NIXOS ]; then
      TARGET="linux-x64-musl"
    elif [ -f /etc/os-release ] && grep -qi 'ID=nixos' /etc/os-release 2>/dev/null; then
      TARGET="linux-x64-musl"
    elif [ -f /etc/alpine-release ]; then
      TARGET="linux-x64-musl"
    elif command -v ldd >/dev/null 2>&1 && ldd --version 2>&1 | grep -qi musl; then
      TARGET="linux-x64-musl"
    else
      TARGET="linux-x64"
    fi
    ;;
  *)
    echo "error: unsupported OS: $OS" >&2
    exit 1
    ;;
esac

ASSET="zed-models-sync-${TARGET}"

if [ "$VERSION" = "latest" ]; then
  URL="https://github.com/${REPO}/releases/latest/download/${ASSET}"
else
  URL="https://github.com/${REPO}/releases/download/${VERSION}/${ASSET}"
fi

mkdir -p "$INSTALL_DIR"
DEST="$INSTALL_DIR/zed-models-sync"

echo "Downloading $URL"
if command -v curl >/dev/null 2>&1; then
  curl -fSL --progress-bar "$URL" -o "$DEST"
elif command -v wget >/dev/null 2>&1; then
  wget -q --show-progress "$URL" -O "$DEST"
else
  echo "error: neither curl nor wget is available" >&2
  exit 1
fi

chmod +x "$DEST"

echo
echo "Installed: $DEST"
echo

case ":$PATH:" in
  *":$INSTALL_DIR:"*)
    echo "$INSTALL_DIR is already in your PATH."
    ;;
  *)
    echo "$INSTALL_DIR is NOT in your PATH yet. Add this line to your shell config:"
    echo
    echo "    export PATH=\"$INSTALL_DIR:\$PATH\""
    echo
    echo "Then restart your terminal."
    ;;
esac

echo
echo "Next step:"
echo "    zed-models-sync init"
