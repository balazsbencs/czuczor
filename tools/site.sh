#!/bin/sh
# Builds the folder site/ for GitHub Pages: sh tools/site.sh <version>
# Browsers keep each file for some minutes. So all files of one version live in one folder, and a phone can never mix a new map with old light.
set -eu
dir="v-$(printf %.10s "$1")"
rm -rf site
mkdir -p "site/$dir"
cp -R public/. "site/$dir/"
rm "site/$dir/index.html"
sed "s#<meta charset=[^>]*>#&<base href=\"$dir/\">#" public/index.html > site/index.html
grep -q "<base href=\"$dir/\">" site/index.html
