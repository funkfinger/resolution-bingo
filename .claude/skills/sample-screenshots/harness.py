"""Puts the temporary screenshot harness into the working tree. shots.sh takes it out again.

Each edit names the text it expects to find. If the app has changed and the text is gone,
this stops before changing anything: fix the edit here, do not force it.
"""
import pathlib
import shutil
import sys

here = pathlib.Path(__file__).parent
root = pathlib.Path(sys.argv[1])

SCHEME = """  const system = useColorScheme();
  // TEMPORARY (sample-screenshots): ?scheme=light or dark, since a browser cannot choose.
  const forced =
    typeof window !== 'undefined' && window.location
      ? new URLSearchParams(window.location.search).get('scheme')
      : null;
  return (forced ?? system) === 'dark' ? palettes.dark : palettes.light;
"""

edits = {
    'src/app/friends.tsx': [
        (
            "export default function Friends() {\n  return <FriendsScreen />;\n}",
            "import { clients } from '@/zz-fake';\n\n"
            "export default function Friends() {\n"
            "  const q = new URLSearchParams(window.location.search);\n"
            "  return <FriendsScreen client={clients[Number(q.get('n') ?? 3)]} />;\n}",
        )
    ],
    'src/app/account.tsx': [
        (
            "  return <AccountScreen onLeave={() => router.replace('/')} />;",
            "  return <AccountScreen client={require('@/zz-fake').clients[3]} onLeave={() => router.replace('/')} />;",
        )
    ],
    'src/theme.ts': [
        (
            "  return useColorScheme() === 'dark' ? palettes.dark : palettes.light;\n",
            SCHEME,
        ),
    ],
    'src/notifications/push.ts': [
        (
            "const supported = Platform.OS !== 'web';\n",
            "// TEMPORARY (sample-screenshots): ?push=1 pretends a phone never asked, ?push=on one that said yes.\n"
            "const pretended =\n"
            "  typeof window !== 'undefined' && window.location\n"
            "    ? new URLSearchParams(window.location.search).get('push')\n"
            "    : null;\n"
            "const pretend = pretended !== null;\n"
            "const supported = Platform.OS !== 'web';\n",
        ),
        (
            "  supported,\n  async permission() {\n    if (!supported) return 'denied';",
            "  supported: supported || pretend,\n  async permission() {\n"
            "    if (pretend) return pretended === 'on' ? 'granted' : 'undetermined';\n    if (!supported) return 'denied';",
        ),
    ],
}

changed = {}
for name, pairs in edits.items():
    text = (root / name).read_text()
    for before, after in pairs:
        if text.count(before) != 1:
            sys.exit(f'sample-screenshots: {name} no longer has the text the harness edits:\n{before}')
        text = text.replace(before, after)
    changed[name] = text

# Past the first-open introduction: runs as the theme loads, before the app asks.
changed['src/theme.ts'] += (
    "\nif (typeof window !== 'undefined' && window.localStorage)"
    " window.localStorage.setItem('intro.v1', 'seen');\n"
    # ?push=on: this phone was asked and said yes, as the app remembers it.
    "if (typeof window !== 'undefined' && window.localStorage &&"
    " new URLSearchParams(window.location.search).get('push') === 'on')"
    " window.localStorage.setItem('notifications.v1', JSON.stringify({ choice: 'on' }));\n"
)

for name, text in changed.items():
    (root / name).write_text(text)
shutil.copy(here / 'fake-server.ts.txt', root / 'src/zz-fake.ts')
(root / 'public').mkdir(exist_ok=True)
shutil.copy(here / 'frame.html', root / 'public/zz-frame.html')
