#!/usr/bin/env python3
"""Install a fresh Pi profile without copying credentials or replacing existing data."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parent
HOME = Path.home()
TARGET = HOME / '.pi/agent'


def save(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n')


def template(path):
    return json.loads(path.read_text().replace('@HOME@', json.dumps(str(HOME))[1:-1]))


def install(profile):
    os.umask(0o077)
    if TARGET.exists() or TARGET.is_symlink():
        sys.exit(f'Refusing to overwrite {TARGET}')
    TARGET.parent.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(dir=TARGET.parent) as tmp:
        agent = Path(tmp) / 'agent'
        shutil.copytree(ROOT / 'agent', agent)
        settings = template(agent / 'settings.json')
        plugins = template(ROOT / 'plugins.json')
        if profile == 'lab':
            desktop = 'codex-computer-use-mcp'
            settings['packages'].remove('npm:' + desktop)
            del plugins[desktop]
        else:
            save(agent / 'mcp.json', template(ROOT / 'mac/mcp.json'))
            shutil.copytree(ROOT / 'mac/unicorn-arena', agent / 'skills/unicorn-arena')
        save(agent / 'settings.json', settings)
        npm = agent / 'npm'
        npm.mkdir()
        save(npm / 'package.json', {'private': True, 'dependencies': plugins})
        subprocess.run(['npm', 'install', '--no-audit', '--no-fund'], cwd=npm, check=True)
        agent.chmod(0o700)
        agent.rename(TARGET)
    rules = HOME / 'AGENTS.md'
    if not rules.exists() and not rules.is_symlink():
        shutil.copyfile(ROOT / 'home-AGENTS.md', rules)
    print(f'Installed {profile} in {TARGET}. Configure codexapi in private auth.json.')


if __name__ == '__main__':
    if sys.argv[1:] not in (['lab'], ['mac']):
        sys.exit('Usage: python3 install.py lab|mac')
    install(sys.argv[1])
