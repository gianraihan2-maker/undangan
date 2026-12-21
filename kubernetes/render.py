#!/usr/bin/env python3
"""Cetak manifest lengkap tanpa koneksi cluster. Python standar tanpa paket lain."""
import argparse
import re
from pathlib import Path

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--host", required=True, help="Nama DNS saja, tanpa protokol atau path")
parser.add_argument("--image", required=True, help="Alamat image dengan tag unik atau digest")
parser.add_argument("--tls-secret", default="", help="Secret TLS yang sudah ada di ciomy")
args = parser.parse_args()
label = r"[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?"
dns = rf"{label}(?:\.{label})*"

if (not re.fullmatch(dns, args.host) or "." not in args.host or len(args.host)>253
        or not re.search(r"[a-z]", args.host.rsplit(".",1)[1])):
    parser.error("Gunakan subdomain undangan yang valid.")
if args.host == "liveciomy.my.id":
    parser.error("Pilih subdomain terpisah agar rute utama Ciomy Live tetap berfungsi.")
if args.tls_secret and (len(args.tls_secret)>253 or not re.fullmatch(dns,args.tls_secret)):
    parser.error("Nama Secret TLS tidak valid.")
repo = r"(?:[a-z0-9.-]+(?::[0-9]+)?/)?(?:[a-z0-9]+(?:[._-]+[a-z0-9]+)*/)*[a-z0-9]+(?:[._-]+[a-z0-9]+)*"
version = r"(?::[a-zA-Z0-9_][a-zA-Z0-9_.-]{0,127}|@sha256:[0-9a-f]{64})"
if not re.fullmatch(repo+version,args.image) or args.image.endswith(":latest"):
    parser.error("Gunakan alamat image dengan tag unik atau digest sha256.")

text=Path(__file__).with_name("apply.yaml").read_text(encoding="utf-8")
text=text.replace('"localhost/kunikita-invitation:2026-v1"', '"'+args.image+'"')
if args.tls_secret:
    text=text.replace("router.entrypoints: web\n", 'router.entrypoints: websecure\n    traefik.ingress.kubernetes.io/router.tls: "true"\n')
    text=text.replace("  rules:\n", '  tls:\n    - hosts: ["undangan.example.com"]\n      secretName: "'+args.tls_secret+'"\n  rules:\n')
text=text.replace('"undangan.example.com"', '"'+args.host+'"')
print(text, end="")
