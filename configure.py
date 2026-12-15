"""Select public settings in tracked static files. Never edits CNAME or API hosts."""
import argparse
from pathlib import Path

domains = {"current": "getxhautomation.in", "proposed": "dohatsolutions.com"}
emails = {"current": "hello@getxhautomation.in", "proposed": "sawai@dohatsolutions.com"}
parser = argparse.ArgumentParser(description=__doc__)
for key in ("origin", "email"):
    parser.add_argument("--" + key, choices=domains, help="Omit to leave unchanged")
args = parser.parse_args()
root = Path(__file__).resolve().parent
files = [*root.glob("*.html"), *root.glob("*/index.html"), root / "robots.txt",
         root / "sitemap.xml", root / "assets/js/main.js"]
for path in files:
    original = content = path.read_text()
    if args.origin:
        for domain in domains.values():
            content = content.replace("https://" + domain, "https://" + domains[args.origin])
    if args.email:
        for address in emails.values():
            content = content.replace(address, emails[args.email])
    if original != content:
        path.write_text(content)
