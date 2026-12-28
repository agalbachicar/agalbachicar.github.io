#!/usr/bin/env bash
# Build the site with Hugo and publish it to the gh-pages branch.
#
# Usage: scripts/deploy.sh [--no-push]
#
# GitHub Pages must be set to "Deploy from a branch: gh-pages / (root)"
# (repository Settings -> Pages). That is a one-time setup.
set -euo pipefail

BRANCH="gh-pages"
REMOTE="origin"
PUSH=1
[[ "${1:-}" == "--no-push" ]] && PUSH=0

ROOT="$(git rev-parse --show-toplevel)"
cd "$ROOT"
DEPLOY_DIR="$ROOT/.deploy"

if [[ -n "$(git status --porcelain)" ]]; then
  echo "error: working tree has uncommitted changes; commit or stash them first." >&2
  exit 1
fi

command -v hugo >/dev/null || { echo "error: hugo is not installed (see README.md)." >&2; exit 1; }

SRC_SHA="$(git rev-parse --short HEAD)"
SRC_BRANCH="$(git rev-parse --abbrev-ref HEAD)"

# Build into a private temporary folder in the repository (the snap
# build of Hugo cannot see /tmp), not public/: a running
# `hugo server -D` can write draft pages into public/ during the deploy.
BUILD_DIR="$(mktemp -d "$ROOT/.build.XXXXXX")"
trap 'rm -rf "$BUILD_DIR"' EXIT

echo "==> Building site from $SRC_BRANCH@$SRC_SHA"
hugo --gc --minify --destination "$BUILD_DIR"

if [[ -e "$BUILD_DIR/projects" ]]; then
  echo "error: the build contains draft pages (projects/); not deploying." >&2
  exit 1
fi

# Set up a worktree for the gh-pages branch.
git worktree prune
if [[ ! -d "$DEPLOY_DIR" ]]; then
  git fetch "$REMOTE" "$BRANCH" 2>/dev/null || true
  if git show-ref --verify --quiet "refs/heads/$BRANCH"; then
    git worktree add "$DEPLOY_DIR" "$BRANCH"
  elif git show-ref --verify --quiet "refs/remotes/$REMOTE/$BRANCH"; then
    git worktree add -b "$BRANCH" "$DEPLOY_DIR" "$REMOTE/$BRANCH"
  else
    echo "==> Creating orphan branch $BRANCH"
    git worktree add --detach "$DEPLOY_DIR"
    git -C "$DEPLOY_DIR" checkout --orphan "$BRANCH"
    git -C "$DEPLOY_DIR" rm -rf --quiet . || true
  fi
fi

echo "==> Syncing the build into $BRANCH"
# Remove everything except .git, then copy the fresh build.
find "$DEPLOY_DIR" -mindepth 1 -maxdepth 1 ! -name .git -exec rm -rf {} +
cp -a "$BUILD_DIR"/. "$DEPLOY_DIR/"
touch "$DEPLOY_DIR/.nojekyll"

git -C "$DEPLOY_DIR" add --all
if git -C "$DEPLOY_DIR" diff --cached --quiet; then
  echo "==> Nothing changed; site is up to date."
else
  git -C "$DEPLOY_DIR" commit --quiet -m "Deploy $SRC_SHA from $SRC_BRANCH"
  echo "==> Committed: $(git -C "$DEPLOY_DIR" log -1 --oneline)"
fi

if [[ "$PUSH" == 1 ]]; then
  echo "==> Pushing $BRANCH to $REMOTE"
  git -C "$DEPLOY_DIR" push "$REMOTE" "$BRANCH"
  echo "==> Done. The site updates at https://agalbachicar.github.io/ within a minute or two."
else
  echo "==> Skipped push (--no-push). Inspect $DEPLOY_DIR, then run: git -C .deploy push $REMOTE $BRANCH"
fi
