#!/usr/bin/env python3
"""Single-process, fail-closed arena supervisor. No model service required."""
import datetime
import fcntl
import json
import pathlib
import subprocess
import time

ROOT = pathlib.Path(__file__).resolve().parent
STATE = pathlib.Path.home() / 'Library/Application Support/ArenaMacro'
STATE.mkdir(parents=True, exist_ok=True)
lock = (STATE / 'guardian.lock').open('w')
try:
    fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
except BlockingIOError:
    raise SystemExit('Another guardian is running')
TARGET = 10000

def log(status, **fields):
    record = dict(time=datetime.datetime.now().isoformat(), status=status, **fields)
    print(json.dumps(record, ensure_ascii=False), flush=True)
    (STATE / 'status.json').write_text(json.dumps(record, ensure_ascii=False, indent=2))

def balance():
    values = []
    for _ in range(2):
        result = subprocess.run([str(ROOT / 'balance')], capture_output=True, text=True, timeout=20)
        if result.returncode:
            raise RuntimeError('coin OCR unavailable')
        values.append(int(result.stdout.strip()))
        time.sleep(0.5)
    if values[0] != values[1]:
        raise RuntimeError('coin OCR inconsistent')
    return values[0]

def run(*args):
    p = subprocess.run([str(ROOT / 'arena'), '--run', *args], timeout=100)
    if p.returncode:
        raise RuntimeError('input stopped; inspect current screen before restarting')

try:
    coins = balance()
    log('starting', coins=coins, target=TARGET)
    # Starting contract: free-battle list, possibly a previously won opponent.
    run('--refresh-only')
    for round_number in range(1, 1001):
        if coins >= TARGET:
            log('target_reached', coins=coins, target=TARGET)
            break
        before = coins
        run()
        coins = balance()
        # Random refreshed opponents are not guaranteed to lose: stop on no reward.
        if not 1 <= coins - before <= 100:
            raise RuntimeError(f'no credible reward: {before} -> {coins}; inspect result/list')
        log('reward_verified', round=round_number, before=before, coins=coins, target=TARGET)
        if coins >= TARGET:
            log('target_reached', coins=coins, target=TARGET)
            break
        run('--refresh-only')
    else:
        log('round_limit', coins=coins)
except (Exception, KeyboardInterrupt) as error:
    log('stopped', reason=str(error))
    raise SystemExit(1)
