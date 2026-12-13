#!/bin/sh
# Publish the site to AWS Amplify (app "funkfinger-site"). Needs Node, and the
# AWS command line tool signed in as a user with Amplify access.
#
#   ./deploy.sh
#
# The site is built from src/ into _site/ and checked first; nothing is
# uploaded if the build or a check fails. Only _site/ goes up, so bingo-share/
# (its own site, with its own deploy script) and everything else stay behind.
set -eu

APP_ID=d2vsw2qs72wj9q
BRANCH=main

cd "$(dirname "$0")"

# The packages as package-lock.json names them, a fresh build, then the checks.
npm ci --silent
rm -rf _site
npm test

zip_file=$(mktemp -t funkfinger-site).zip
trap 'rm -f "$zip_file"' EXIT

(cd _site && zip -q -r "$zip_file" . -x '.DS_Store' -x '*/.DS_Store')

set -- $(aws amplify create-deployment --app-id "$APP_ID" --branch-name "$BRANCH" \
  --query '[jobId,zipUploadUrl]' --output text)
job_id=$1
upload_url=$2

curl -sS --fail -X PUT -H 'Content-Type: application/zip' --data-binary "@$zip_file" "$upload_url"
aws amplify start-deployment --app-id "$APP_ID" --branch-name "$BRANCH" --job-id "$job_id" \
  --query 'jobSummary.status' --output text

while :; do
  status=$(aws amplify get-job --app-id "$APP_ID" --branch-name "$BRANCH" --job-id "$job_id" \
    --query 'job.summary.status' --output text)
  case "$status" in
    SUCCEED) echo "Live: https://$BRANCH.$APP_ID.amplifyapp.com/"; exit 0 ;;
    FAILED | CANCELLED) echo "Deploy $status" >&2; exit 1 ;;
  esac
  sleep 3
done
