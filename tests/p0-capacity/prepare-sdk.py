from pathlib import Path
import hashlib
import urllib.request

checksums = {
    'app': '4d9abd3498468cf6a2d8d9c88f466da0a70ceec578bd15e9607fa0fb66f5eeef',
    'auth': '5eea4f1cb34b394f5fce7d2f5be6ad35997713456bd283e55c372b5fe889dace',
    'firestore': '7ce152a02ebc911c925ca120cb75482a8f810215e776717fb3b530cdac04a550',
}
for module, expected in checksums.items():
    path = Path('firebase-' + module + '.js')
    if not path.exists():
        url = 'https://www.gstatic.com/firebasejs/11.10.0/' + path.name
        path.write_bytes(urllib.request.urlopen(url).read())
    assert hashlib.sha256(path.read_bytes()).hexdigest() == expected
source = Path('firebase-firestore.js').read_text()
hooks = {
    'function __PRIVATE_logDebug(e,...i){': 'globalThis.onWire(e,i);',
    'function runTransaction(e,i,s){': 'globalThis.addCount("tx");const cb=i;i=(...a)=>{globalThis.addCount("txAttempts");return cb(...a)};',
}
for signature, hook in hooks.items():
    assert source.count(signature) == 1
    source = source.replace(signature, signature + hook)
Path('metered-sdk.js').write_text(source)
