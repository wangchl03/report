#!/bin/zsh
# One implementation for manual and scheduled T7 refreshes.
set -euo pipefail
umask 077
T7_PYTHON_BIN="${T7_PYTHON:-$(command -v python3)}"
exec "$T7_PYTHON_BIN" - "$@" <<'PY'
import datetime as dt
import fcntl
import json
import os
from pathlib import Path
import re
import signal
import stat
import subprocess
import sys
import time

TZ = dt.timezone(dt.timedelta(hours=8), 'Asia/Shanghai')
environment = dict(os.environ)
state_dir = Path(environment.get('T7_REFRESH_STATE_DIR', str(Path.home() / 'Library/Application Support/t7-dashboard-refresh')))
state_dir.mkdir(parents=True, exist_ok=True)
status_path = state_dir / 'status.json'
log_path = state_dir / 'refresh.log'
lock_file = (state_dir / 'refresh.lock').open('a+')
try:
    fcntl.flock(lock_file, fcntl.LOCK_EX | fcntl.LOCK_NB)
except BlockingIOError:
    print(f"[{dt.datetime.now(TZ).isoformat(timespec='seconds')}] Another T7 refresh is running; skipped.", flush=True)
    sys.exit(0)
lock_file.seek(0)
lock_file.truncate()
lock_file.write(str(os.getpid()))
lock_file.flush()
state = dict(status='running', phase='initialization', pid=os.getpid(),
             started_at=dt.datetime.now(TZ).isoformat(), timezone='Asia/Shanghai')
secret_values = []
child = None
repo = None
retry_count = 3
retry_delay = max(0, float(environment.get('T7_RETRY_DELAY_SECONDS', '3')))


class RefreshError(Exception):
    pass


def redact(value):
    text = str(value)
    for secret in secret_values:
        if secret:
            text = text.replace(secret, '[REDACTED]')
    return re.sub(r'(https?://)[^\s/@]+:[^\s/@]+@', r'\1[REDACTED]@', text)


def log(message):
    line = f"[{dt.datetime.now(TZ).isoformat(timespec='seconds')}] {redact(message)}"
    print(line, flush=True)
    with log_path.open('a', encoding='utf-8') as stream:
        stream.write(line + '\n')


def update(**values):
    state.update(values, updated_at=dt.datetime.now(TZ).isoformat())
    temporary = state_dir / f'status.{os.getpid()}.tmp'
    temporary.write_text(json.dumps(state, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    os.replace(temporary, status_path)


def phase(name):
    update(phase=name)
    log(name)


def terminate_child():
    global child
    if child is not None and child.poll() is None:
        os.killpg(child.pid, signal.SIGTERM)
        try:
            child.wait(timeout=5)
        except subprocess.TimeoutExpired:
            os.killpg(child.pid, signal.SIGKILL)
            child.wait()


def interrupted(signum, _frame):
    raise RefreshError(f'Refresh interrupted by signal {signum}; local files and commits retained.')


signal.signal(signal.SIGTERM, interrupted)
signal.signal(signal.SIGINT, interrupted)


def command(arguments, *, check=True, timeout=180, visible=True):
    global child
    child = subprocess.Popen(arguments, cwd=repo, env=environment, stdout=subprocess.PIPE,
                             stderr=subprocess.STDOUT, text=True, start_new_session=True)
    try:
        output, _ = child.communicate(timeout=timeout)
    except subprocess.TimeoutExpired:
        terminate_child()
        raise RefreshError(f'{arguments[0]} timed out after {timeout}s; local changes retained.')
    if visible:
        for line in output.splitlines():
            log(line)
    return_code = child.returncode
    child = None
    if check and return_code:
        raise RefreshError(f'{arguments[0]} failed (exit {return_code}) during {state["phase"]}. See refresh.log.')
    return return_code, output


def git(*arguments, **options):
    return command(['git', '-c', 'http.lowSpeedLimit=100', '-c', 'http.lowSpeedTime=30',
                    *arguments], **options)


def fetch_remote():
    last_error = None
    for attempt in range(1, retry_count + 1):
        update(network_operation='fetch', network_attempt=attempt)
        try:
            code, _ = git('fetch', '--no-tags', 'origin', 'main', check=False)
            if code == 0:
                return
            last_error = f'fetch failed (exit {code})'
        except RefreshError as error:
            last_error = str(error)
            log(last_error)
        if attempt < retry_count:
            time.sleep(retry_delay * attempt)
    raise RefreshError(f'Network fetch failed after {retry_count} attempts: {last_error}')


def ensure_no_unfinished_operation():
    _, location = git('rev-parse', '--git-dir', visible=False)
    git_dir = Path(location.strip())
    if not git_dir.is_absolute():
        git_dir = repo / git_dir
    for marker in ('MERGE_HEAD', 'CHERRY_PICK_HEAD', 'REVERT_HEAD', 'rebase-merge', 'rebase-apply'):
        if (git_dir / marker).exists():
            raise RefreshError(f'Unfinished Git operation ({marker}); resolve it before the next run. Nothing was discarded.')
    code, _ = git('diff', '--cached', '--quiet', check=False, visible=False)
    if code:
        raise RefreshError('Pre-existing staged changes found; commit or unstage them before this job. They were retained.')


def owns(filename):
    if filename in ('t7.html', 't7-credit.html', 'appendix_t7_0818_dashboard.py',
                    'appendix_t7_credit_pass_dashboard.py', 'scripts/refresh_t7_dashboard.sh',
                    'scripts/com.sunyingylyd.t7dashboard.refresh.plist'):
        return True
    return any(re.fullmatch(pattern, filename) for pattern in (
        r't7-(?:\d{4}|cumulative)(?:-credit)?\.html',
        r't7_(?:\d{4}|cumulative)_(?:dashboard|credit)_data\.json',
        r'appendix_t7_(?:\d{4}|cumulative)_(?:dashboard|credit)\.sql',
    ))


def changed_owned_paths():
    _, tracked = git('diff', '--name-only', '-z', visible=False)
    _, untracked = git('ls-files', '--others', '--exclude-standard', '-z', visible=False)
    return sorted({name for name in (tracked + untracked).split('\0') if name and owns(name)})


def commit_owned(message):
    paths = changed_owned_paths()
    if not paths:
        return False
    git('add', '-A', '--', *paths)
    # Explicit paths keep unrelated working-tree/index changes out of this commit.
    git('commit', '-m', message, '--', *paths)
    update(last_local_commit=git('rev-parse', 'HEAD', visible=False)[1].strip())
    return True


def merge_remote():
    code, _ = git('merge', '--no-edit', 'origin/main', check=False)
    if code:
        raise RefreshError('Remote synchronization needs conflict resolution. Both sides remain intact; no reset or force push was used.')


def push_with_recovery():
    for attempt in range(1, retry_count + 1):
        phase(f'publish_attempt_{attempt}')
        update(network_operation='push', network_attempt=attempt)
        try:
            code, _ = git('push', '--porcelain', 'origin', 'HEAD:main', check=False)
        except RefreshError as error:
            code = 1
            log(str(error))
        if code == 0:
            return
        if attempt < retry_count:
            log('Push did not complete; fetching and merging remote commits before retry.')
            fetch_remote()
            merge_remote()
            time.sleep(retry_delay * attempt)
    raise RefreshError(f'Publish failed after {retry_count} attempts. Generated files and local commits remain; the next run can resume.')


try:
    update()
    phase('load_environment')
    env_file = Path(environment.get('ENV_FILE', str(Path.home() / '.t7_dashboard.env')))
    if env_file.exists():
        metadata = env_file.stat()
        if metadata.st_uid != os.geteuid() or stat.S_IMODE(metadata.st_mode) & 0o022:
            raise RefreshError('Environment file must be owned by this user and not writable by group/others.')
        loaded = subprocess.run(['/bin/zsh', '-f', '-c', 'set -e; set -a; source "$1" >/dev/null; /usr/bin/env -0',
                                 't7-env', str(env_file)], capture_output=True, env=environment, timeout=15)
        if loaded.returncode:
            raise RefreshError('Could not load the environment file; its content was not logged.')
        for entry in loaded.stdout.split(b'\0'):
            if b'=' in entry:
                key, value = entry.split(b'=', 1)
                environment[key.decode()] = value.decode()
    secret_values[:] = [value for key, value in environment.items()
                        if re.search(r'PASSWORD|TOKEN|SECRET|API_KEY|PRIVATE_KEY', key, re.I) and value]
    if not environment.get('PGPASSWORD'):
        raise RefreshError('Missing PGPASSWORD; configure the private environment file.')
    environment.update(GIT_TERMINAL_PROMPT='0', GCM_INTERACTIVE='never', GIT_MERGE_AUTOEDIT='no')
    environment.setdefault('GIT_SSH_COMMAND', 'ssh -oBatchMode=yes -oConnectTimeout=15 -oConnectionAttempts=1')
    repo = Path(environment.get('PAGES_REPO', str(Path.home() / 'Library/Application Support/wangchl03-report'))).resolve()
    update(repository=str(repo))
    if not (repo / '.git').exists():
        raise RefreshError('Configured repository does not exist or is not a Git checkout.')
    if git('branch', '--show-current', visible=False)[1].strip() != 'main':
        raise RefreshError('Scheduled refresh requires main; no branch was changed.')
    phase('preflight')
    ensure_no_unfinished_operation()
    # Preserve partial output from a failed run before remote synchronization.
    commit_owned(f'Checkpoint T7 refresh files before synchronization ({dt.datetime.now(TZ).isoformat(timespec="seconds")})')
    phase('synchronize')
    fetch_remote()
    merge_remote()
    phase('generate_recall_dashboard')
    command([sys.executable, 'appendix_t7_0818_dashboard.py'], timeout=1800)
    phase('generate_credit_dashboard')
    command([sys.executable, 'appendix_t7_credit_pass_dashboard.py'], timeout=1800)
    phase('commit_generated_files')
    commit_owned(f'Refresh T7 recall dashboards for {dt.datetime.now(TZ).date()}.')
    push_with_recovery()
    update(status='success', phase='complete', finished_at=dt.datetime.now(TZ).isoformat(),
           published_commit=git('rev-parse', 'HEAD', visible=False)[1].strip(), exit_code=0)
    log('T7 refresh and publication completed.')
except Exception as error:
    terminate_child()
    update(status='failed', finished_at=dt.datetime.now(TZ).isoformat(), error=redact(error), exit_code=1)
    log(f'FAILED: {error}')
    sys.exit(1)
finally:
    terminate_child()
    fcntl.flock(lock_file, fcntl.LOCK_UN)
    lock_file.close()
PY
