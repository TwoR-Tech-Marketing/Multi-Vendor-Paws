#!/usr/bin/env bash
set -euo pipefail

domain=vendor.tenderpaws.store
mode=${1:-dry-run}
state=${RUNNER_TEMP:?}/portal-promotion
if [[ $mode == recover && ! -s $state ]]; then exit 0; fi
work=$(mktemp -d "$RUNNER_TEMP/portal.XXXXXX")
previous=unknown
candidate=unknown
armed=false
target=live

vc() {
  vercel "$@" --token "$VERCEL_TOKEN" --scope "$VERCEL_ORG_ID" </dev/null 2>/dev/null
}

check() {
  local label=$1
  shift
  if "$@"; then
    echo "PASS $label"
  else
    echo "FAIL $label" >&2
    return 1
  fi
}

retry() {
  local attempt
  for attempt in 1 2 3; do
    if "$@"; then return 0; fi
    if [[ $attempt != 3 ]]; then sleep 2; fi
  done
  return 1
}

inspect() {
  local id
  id=$(vc inspect "$@" --json | jq -er '.id' 2>/dev/null) || return 1
  [[ $id =~ ^dpl_[a-zA-Z0-9_-]+$ ]] || return 1
  echo "$id"
}

serves() {
  local current
  current=$(inspect "$domain") && [[ $current == "$1" ]]
}

rollback() {
  vc rollback "$previous" --yes >/dev/null || { echo "FAIL rollback"; return 1; }
  sleep 10
  check "domain restored to $previous" retry serves "$previous" || return 1
  rm -f "$state"
}

finish() {
  local status=$? result=PASS
  trap - EXIT
  set +e
  if [[ $armed == true ]]; then
    status=1
    rollback || echo "FAIL rollback requires attention" >&2
  fi
  if (( status != 0 )); then result=FAIL; fi
  printf 'Portal %s **%s** | Commit %s | Previous %s | New %s\n' \
    "$mode" "$result" "$GITHUB_SHA" "$previous" "$candidate" | tee -a "${GITHUB_STEP_SUMMARY:-/dev/null}"
  rm -rf "$work"
  exit "$status"
}
# A signal can arrive while the promotion command has stdout redirected.
exec 3>&1
trap 'finish >&3' EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

request() {
  local path=$1 status
  local options=(--silent --connect-timeout 4 --max-time 30 --output "$work/body"
                 --dump-header "$work/headers" --write-out '%{http_code}')
  if [[ $target == staged ]]; then
    status=$(vercel curl "$path" --deployment "$url" --token "$VERCEL_TOKEN" \
      --scope "$VERCEL_ORG_ID" -- "${options[@]}" </dev/null 2>/dev/null) || return 1
  else
    status=$(curl "https://$domain$path" "${options[@]}") || return 1
  fi
  case $path in
    /api/auth/me) [[ $status == 401 ]] ;;
    /dashboard) [[ $status =~ ^30[78]$ ]] &&
      grep -Eiq '^location:[[:space:]]*(https://[^/]+)?/login([?]|[[:space:]]|$)' "$work/headers" ;;
    /login) [[ $status == 200 ]] && grep -Fq 'Tender Paws' "$work/body" &&
      grep -Eiq '^content-security-policy:[[:space:]]*[^[:space:]]' "$work/headers" ;;
    /register) [[ $status == 200 ]] && grep -Fq VerifiedRegistration "$work/body" ;;
    /api/health) [[ $status == 200 ]] &&
      jq -e '.ok == true and .firebaseAdminConfigured == true and .missingEnvKeys == []' "$work/body" >/dev/null 2>&1 ;;
    /api/health/firebase) [[ $status == 200 ]] && jq -e '.ok == true' "$work/body" >/dev/null 2>&1 ;;
    /) [[ $status == 200 ]] ;;
  esac
}

verify() {
  local path
  target=$1
  shift
  for path in /login /api/health /register "$@"; do
    check "$target $path" retry request "$path"
  done
}

settings() {
  local names key
  names=$(vc env ls production | awk '{print $1}') || return 1
  for key in FIREBASE_{PROJECT_ID,CLIENT_EMAIL,PRIVATE_KEY,STORAGE_BUCKET} \
    NEXT_PUBLIC_FIREBASE_{API_KEY,APP_ID,AUTH_DOMAIN,MESSAGING_SENDER_ID,PROJECT_ID,STORAGE_BUCKET} \
    NEXT_PUBLIC_GOOGLE_MAPS_API_KEY MULTI_TYPE_VENDORS_ENABLED; do
    grep -Fxq "$key" <<< "$names" || { echo "FAIL missing $key" >&2; return 1; }
  done
  [[ $names != *EMULATOR_HOST* ]]
}

clean_logs() {
  vc logs --deployment "$url" --query level:error --limit 20 --json |
    jq -se 'length == 1 and .[0].type == "summary" and .[0].recordsReturned == 0' >/dev/null 2>&1
}

stage() {
  mkdir "$work/src" || return 1
  git archive "$GITHUB_SHA" | tar -x -C "$work/src" || return 1
  vercel deploy "$work/src" --prod --skip-domain --yes --meta "gitCommitSha=$GITHUB_SHA" \
    --meta gitCommitRef=main --token "$VERCEL_TOKEN" --scope "$VERCEL_ORG_ID" \
    </dev/null >"$work/deploy" 2>&1 || return 1
  url=$(grep -oE 'https://multi-vendor-paws-[a-z0-9]+-[a-z0-9-]+\.vercel\.app' "$work/deploy" | sort -u) || return 1
  [[ $url == https://* && $url != *$'\n'* ]]
}

ready() {
  candidate=$(vc inspect "$url" --wait --timeout 10m --json |
    jq -er 'select(.readyState == "READY") | .id | select(test("^dpl_[a-zA-Z0-9_-]+$"))' 2>/dev/null)
}

case $mode in
  dry-run) verify live /; exit 0 ;;
  recover|deploy) ;;
  *) exit 2 ;;
esac

for key in VERCEL_TOKEN VERCEL_ORG_ID VERCEL_PROJECT_ID; do
  [[ -n ${!key:-} ]] || { echo "FAIL missing $key" >&2; exit 1; }
done
if [[ $mode == recover ]]; then
  read -r previous candidate < "$state"
  [[ $previous =~ ^dpl_[a-zA-Z0-9_-]+$ && $candidate =~ ^dpl_[a-zA-Z0-9_-]+$ ]]
  rollback
  exit 1
fi

check "production setting names" retry settings
previous=$(retry inspect "$domain") || { echo "FAIL live deployment"; exit 1; }
echo "PASS live deployment $previous"
check "stage commit" stage
check "deployment ready" retry ready
verify staged /api/health/firebase /api/auth/me /dashboard
sleep 5
check "no staged errors" retry clean_logs
current=$(retry inspect "$domain") || { echo "FAIL live deployment"; exit 1; }
check "live deployment unchanged" test "$current" = "$previous"

printf '%s %s\n' "$previous" "$candidate" > "$state"
armed=true
check "promotion" vc promote "$candidate" --yes --timeout 5m
sleep 10
check "domain serves $candidate" retry serves "$candidate"
verify live /
armed=false
