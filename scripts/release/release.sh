#!/bin/sh
# Checks that a version can be released and writes its notes. It creates nothing: .github/workflows/release.yml does.
#   sh scripts/release/release.sh <version> <commit> <notes file>
# Needs gh with read access to the repository (GH_TOKEN).
set -eu
version=$1
sha=$2
notes=$3

fail() { echo "release: $1" >&2; exit 1; }

printf '%s\n' "$version" | grep -Eq '^[0-9]+\.[0-9]+\.[0-9]+$' || fail "\"$version\" is not a version X.Y.Z"

for file in package.json packages/*/package.json; do
  grep -Fq "\"version\": \"$version\"" "$file" || fail "$file is not at $version"
done
chart=deploy/helm/git-wrapped/Chart.yaml
grep -Fxq "version: $version" "$chart" || fail "the version of $chart is not $version"
grep -Fxq "appVersion: \"$version\"" "$chart" || fail "the appVersion of $chart is not $version"

# The notes are the section of the version in the changelog.
awk -v head="## $version" '$0 == head { on = 1; next } on && /^## / { exit } on' CHANGELOG.md > "$notes"
grep -q '[^[:space:]]' "$notes" || fail "CHANGELOG.md has no section \"## $version\""

git merge-base --is-ancestor "$sha" origin/main || fail "$sha is not on main"

ci=$(gh run list --workflow ci.yml --commit "$sha" --branch main --event push --limit 1 --json conclusion --jq '.[0].conclusion // ""')
[ "$ci" = success ] || fail "CI of $sha is not green (${ci:-not finished or not run})"

echo "release: $version at $sha can be released"
