#!/usr/bin/env bash
# Vercel runs this before each build: exit 0 skips the build, exit 1 builds.
# The phone app lives in apps/ and its modules in packages/. The site uses neither, so
# a push that only touches them has nothing to build. If anything is unclear, build.
from="${VERCEL_GIT_PREVIOUS_SHA:-}"   # last commit that was built for this branch

if [ -z "$from" ] || ! git cat-file -e "$from^{commit}" 2>/dev/null; then
  echo "No earlier build to compare with: building."
  exit 1
fi
if git diff --quiet "$from" HEAD -- . ':(exclude)apps' ':(exclude)packages'; then
  echo "Only the phone app changed since $from: skipping the site build."
  exit 0
fi
echo "The site changed since $from: building."
exit 1
