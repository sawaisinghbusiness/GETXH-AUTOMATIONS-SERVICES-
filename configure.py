"""Select public settings in tracked static files. Never edits CNAME or API hosts."""
import argparse
from pathlib import Path

domains = {"current": "getxhautomation.in", "proposed": "dohatsolutions.com"}
parser = argparse.ArgumentParser(description=__doc__)
for key in ("origin", "email"):
    parser.add_argument("--" + key, choices=domains, help="Omit to leave unchanged")
args = parser.parse_args()
root = Path(__file__).resolve().parent
files = [*root.glob("*.html"), *root.glob("*/index.html"), root / "robots.txt",
         root / "sitemap.xml", root / "assets/js/main.js"]
for path in files:
    original = content = path.read_text()
    for choice, prefix in [(args.origin, "https://"), (args.email, "hello@")]:
        if choice:
            for domain in domains.values():
                content = content.replace(prefix + domain, prefix + domains[choice])
    if original != content:
        path.write_text(content)
