#!/bin/sh
# Publish the shared-card page to its own AWS Amplify app. Needs the AWS
# command line tool signed in as a user with Amplify access, and Node.
#
#   ./deploy.sh
#
# The tests run first; nothing is uploaded if one fails. Only the page's own
# files go up: the tests, the README and this script stay behind.
set -eu

# The Amplify app "funkfinger-bingo", which serves bingo.funkfinger.com.
APP_ID=d56ooqottr7t2
BRANCH=main

cd "$(dirname "$0")"

if [ -z "$APP_ID" ]; then
  echo "No Amplify app yet: put its id in APP_ID (see README, 'Before it can go live')." >&2
  exit 1
fi

node --test

zip_file=$(mktemp -t bingo-share).zip
trap 'rm -f "$zip_file"' EXIT

zip -q -r "$zip_file" index.html main.js card.js config.js share.css icon.png fonts \
  .well-known \
  -x '.DS_Store' -x '*/.DS_Store'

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
