#!/usr/bin/env python3
"""Run ten attempts; record execution counts without claiming victories."""
import datetime
import fcntl
import json
import pathlib
import subprocess
import time

root = pathlib.Path(__file__).resolve().parent
state = pathlib.Path.home() / 'Library/Application Support/ArenaMacro'
state.mkdir(parents=True, exist_ok=True)
lock = (state / 'guardian.lock').open('w')
try:
    fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
except BlockingIOError:
    raise SystemExit('Another arena batch is running')
session = datetime.datetime.now().strftime('%Y%m%d-%H%M%S')
logfile = state / 'attempts.jsonl'
def log(event, **fields):
    data = dict(time=datetime.datetime.now().isoformat(timespec='seconds'), session=session, event=event, **fields)
    with logfile.open('a') as f:
        f.write(json.dumps(data, ensure_ascii=False) + '\n')
    (state / 'status.json').write_text(json.dumps(data, ensure_ascii=False, indent=2))
    print(json.dumps(data, ensure_ascii=False), flush=True)

def run(*flags):
    result = subprocess.run([str(root / 'arena'), '--run', *flags], timeout=90)
    if result.returncode:
        raise RuntimeError('input sequence interrupted; inspect screen before resuming')

awake = subprocess.Popen(['/usr/bin/caffeinate', '-di'])
completed = 0
try:
    log('batch_started', planned=10, completed=0, target_coins=10000)
    for attempt in range(1, 11):
        start = time.monotonic()
        log('attempt_started', attempt=attempt, completed=completed)
        run('--refresh-only')
        run()
        completed += 1
        log('attempt_completed', attempt=attempt, completed=completed,
            duration_seconds=round(time.monotonic()-start, 1), result='unverified')
    log('batch_completed', completed=completed, next='inspect game and coin balance')
except (Exception, KeyboardInterrupt) as error:
    log('batch_stopped', completed=completed, reason=str(error))
    raise SystemExit(1)
finally:
    awake.terminate()
    awake.wait()
