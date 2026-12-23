#!/usr/bin/env bash
set -euo pipefail

tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
export PATH="$tmp:$PATH" GITHUB_SHA
GITHUB_SHA=$(git rev-parse HEAD)
export VERCEL_TOKEN=stub VERCEL_ORG_ID=stub VERCEL_PROJECT_ID=stub
export RUNNER_TEMP="$tmp" GITHUB_STEP_SUMMARY="$tmp/summary"
cat > "$tmp/vercel" <<'STUB'
#!/usr/bin/env bash
set -eu
cd "$RUNNER_TEMP"
case ${0##*/} in
  sleep) exit 0 ;;
  git)
    [[ $1 == archive && $2 == "$GITHUB_SHA" ]]
    cat source.tar
    exit 0 ;;
  curl) set -- get "${1#https://vendor.tenderpaws.store}" "${@:2}" ;;
esac
echo "$1" >> calls
case $1 in
  env)
    [[ $2 == ls && $3 == production ]]
    printf '%s hidden\n' FIREBASE_{PROJECT_ID,CLIENT_EMAIL,PRIVATE_KEY,STORAGE_BUCKET} \
      NEXT_PUBLIC_FIREBASE_{API_KEY,APP_ID,AUTH_DOMAIN,MESSAGING_SENDER_ID,PROJECT_ID,STORAGE_BUCKET} \
      NEXT_PUBLIC_GOOGLE_MAPS_API_KEY
    if [[ $scenario != setting ]]; then echo MULTI_TYPE_VENDORS_ENABLED; fi ;;
  deploy)
    [[ $2 == "$RUNNER_TEMP"/portal.*/src && -f $2/package.json && ! -e $2/node_modules && ! -e $2/.git ]]
    [[ $* == *"--prod --skip-domain"* && $* == *"gitCommitSha=$GITHUB_SHA"* ]]
    echo '{"url":"https://multi-vendor-paws-abc-test.vercel.app"}' ;;
  inspect)
    if [[ $2 == vendor.tenderpaws.store ]]; then
      printf '{"id":"%s"}\n' "$(cat live)"
    else
      echo '{"readyState":"READY","id":"dpl_new"}'
    fi ;;
  logs)
    echo '{"type":"summary","recordsReturned":0}'
    if [[ $scenario == drift ]]; then echo dpl_other > live; fi ;;
  promote)
    [[ $2 == dpl_new ]]
    echo "$2" > live
    if [[ $scenario == cancel ]]; then kill -TERM "$PPID"; fi
    [[ $scenario != promote ]] ;;
  rollback)
    [[ $2 == dpl_old ]]
    if [[ $scenario == unrestored ]]; then echo dpl_other > live; else echo "$2" > live; fi ;;
  curl|get)
    phase=$1 path=$2
    if [[ $scenario == retry && $(grep -c '^get$' calls) -lt 3 && $phase == get ]]; then exit 18; fi
    while (( $# )); do
      case $1 in
        --output) body=$2 ;;
        --dump-header) headers=$2 ;;
      esac
      shift
    done
    printf 'content-security-policy: default-src\nlocation: /login\n' > "$headers"
    status=200
    case $path in
      /login) echo 'Tender Paws' > "$body" ;;
      /api/health|/api/health/firebase)
        echo '{"ok":true,"firebaseAdminConfigured":true,"missingEnvKeys":[]}' > "$body" ;;
      /api/auth/me) status=401 ;;
      /dashboard) status=307 ;;
      /register)
        echo VerifiedRegistration > "$body"
        if [[ $scenario == preview && $phase == curl ]]; then : > "$body"; fi ;;
      /) if [[ $scenario == live || $scenario == unrestored ]]; then status=500; fi ;;
      *) exit 2 ;;
    esac
    echo "$status" ;;
  *) exit 2 ;;
esac
STUB
chmod +x "$tmp/vercel"
git archive "$GITHUB_SHA" package.json > "$tmp/source.tar"
ln -s vercel "$tmp/git"
ln -s vercel "$tmp/curl"
ln -s vercel "$tmp/sleep"

bad() { echo "FAIL $scenario"; cat "$tmp/output"; exit 1; } # old bash does not stop on a failing [[ ]]
export scenario
for scenario in cancel good preview live drift promote unrestored recover missing setting dry retry; do
  echo dpl_old > "$tmp/live"
  : > "$tmp/calls"
  mode=deploy token=stub expected=dpl_old
  case $scenario in
    good) expected=dpl_new ;;
    drift) expected=dpl_other ;;
    unrestored) expected=dpl_other ;;
    recover)
      mode=recover
      echo dpl_new > "$tmp/live"
      echo "dpl_old dpl_new" > "$tmp/portal-promotion" ;;
    missing) token='' ;;
    dry|retry) mode=dry-run token='' ;;
  esac
  result=fail
  if VERCEL_TOKEN=$token bash scripts/ci/deploy-portal.sh "$mode" > "$tmp/output" 2>&1; then result=pass; fi
  [[ $(cat "$tmp/live") == "$expected" ]] || bad
  case $scenario in
    good|dry|retry) [[ $result == pass ]] || bad ;;
    *) [[ $result == fail ]] || bad ;;
  esac
  case $scenario in
    live|promote|cancel) grep -q "PASS domain restored" "$tmp/output" || bad ;;
    unrestored) grep -q "FAIL domain restored" "$tmp/output" || bad ;;
    recover) grep -q "PASS domain restored" "$tmp/output" || bad ;;
    missing) [[ ! -s $tmp/calls ]] || bad; grep -q 'missing VERCEL_TOKEN' "$tmp/output" || bad ;;
    setting) grep -q 'missing MULTI_TYPE_VENDORS_ENABLED' "$tmp/output" || bad ;;
    dry|retry) [[ $(sort -u "$tmp/calls") == get ]] || bad ;;
    preview|drift) [[ $(grep -Ec '^(promote|rollback)$' "$tmp/calls") == 0 ]] || bad ;;
  esac
  echo "PASS $scenario"
done
