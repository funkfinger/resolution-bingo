#!/bin/sh
# Screenshots on a version's product page, through Apple's API. See SKILL.md,
# "Uploading through Apple's API".
#
#   store.sh look  version:1.2.1
#   store.sh place version:1.2.1 group:IPHONE_DYNAMIC_ISLAND_MEDIUM_PROFILE files:one.png,two.png
set -eu
# Paths in files: are read from where the script was called.
STORE_CALLED_FROM=$PWD
export STORE_CALLED_FROM
cd "$(dirname "$0")/store"
FASTLANE_SKIP_UPDATE_CHECK=1 FASTLANE_HIDE_CHANGELOG=1 FASTLANE_DISABLE_COLORS=1 LC_ALL=en_US.UTF-8 LANG=en_US.UTF-8 \
  exec fastlane "$@"
