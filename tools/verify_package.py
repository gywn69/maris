"""Check immutable source assets against handoff manifest; stdlib only."""
from pathlib import Path
import hashlib,json,sys
root=Path(__file__).resolve().parents[1]
manifest=json.loads((root/'data/manifest.json').read_text(encoding='utf-8'))
errors=[]
for entry in manifest['bundled']:
 p=root/entry['path']
 if not p.is_file(): errors.append('MISSING '+entry['path']);continue
 with p.open('rb') as stream: digest=hashlib.file_digest(stream,'sha256').hexdigest()
 if digest!=entry['sha256'] or p.stat().st_size!=entry['bytes']: errors.append('MISMATCH '+entry['path'])
print(f"Bundled assets: {len(manifest['bundled'])}; errors: {len(errors)}")
for e in errors: print(e)
for e in manifest['external_required']: print('Separate archive (not checked here):',e['filename'],e['sha256'])
sys.exit(bool(errors))
