#!/bin/sh
set -e

# BetterTUI Rust Examples — local setup script
# Bootstraps the core-engine Rust examples package.
# (The examples are built and run via cargo; no Node toolchain involved.)

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

MIN_RUST_MAJOR=1
MIN_RUST_MINOR=88

SCRIPT_DIR=$(cd "$(dirname "$0")" && pwd)
REPO_ROOT=$(cd "$SCRIPT_DIR/../../.." && pwd)

echo "${GREEN}BetterTUI Rust Examples — setup${NC}"
echo "Repo root: $REPO_ROOT"
echo ""

# --- Prerequisite checks --------------------------------------------------

if ! command -v cargo >/dev/null 2>&1; then
  printf "${RED}Error: cargo is not installed.${NC}\n"
  echo "Install Rust >= $MIN_RUST_MAJOR.$MIN_RUST_MINOR (see https://rustup.rs)."
  exit 1
fi

RUST_VERSION=$(rustc -vV | sed -n 's/^rustc //p' | cut -d. -f1-2)
RUST_MAJOR=$(echo "$RUST_VERSION" | cut -d. -f1)
RUST_MINOR=$(echo "$RUST_VERSION" | cut -d. -f2)
if [ "$RUST_MAJOR" -lt "$MIN_RUST_MAJOR" ] || { [ "$RUST_MAJOR" -eq "$MIN_RUST_MAJOR" ] && [ "$RUST_MINOR" -lt "$MIN_RUST_MINOR" ]; }; then
  printf "${RED}Error: rustc $RUST_VERSION detected, but >= $MIN_RUST_MAJOR.$MIN_RUST_MINOR is required.${NC}\n"
  exit 1
fi

echo "${BLUE}Prerequisites OK${NC} (rustc $(rustc -vV | sed -n 's/^rustc //p'))"

# --- Build ----------------------------------------------------------------

echo ""
echo "Building the examples package..."
cd "$SCRIPT_DIR"
cargo build

# --- Done -----------------------------------------------------------------

printf "${GREEN}✓ BetterTUI Rust examples are ready.${NC}\n"
echo ""
printf "${BLUE}Run the example launcher with:${NC}\n"
echo "  cargo run --bin bettertui-examples"
echo ""
echo "Or any example standalone, e.g.:"
echo "  cargo run --bin box_example"
