"""Summarize evaluations at the innermost source node for each document access."""
import json
import re
import sys
from collections import Counter

def counts(path, expected_source=None):
    with open(path) as stream:
        report = json.load(stream)
    files = report['rules']['files']
    if expected_source is not None and len(files) != 1:
        raise ValueError("unexpected number of Rules sources")
    source = files[0]['content']
    if expected_source is not None and source != expected_source:
        raise ValueError("Rules coverage source differs from archived Rules")
    # Only global document access calls. Map.get(...) is not an access call.
    expected = {m.start(): m.group(1) for m in re.finditer(r'(?<![\w.])(getAfter|existsAfter|get|exists)\(', source)}
    sites = {}
    def visit(node):
        pos = node['sourcePosition']
        start = pos['currentOffset']
        name = expected.get(start)
        if name and (start not in sites or pos['endOffset'] < sites[start][0]):
            total = sum(int(value['count']) for value in node.get('values', []))
            defined = sum(int(value['count']) for value in node.get('values', []) if 'undefined' not in value['value'])
            sites[start] = pos['endOffset'], name, total, defined
        for child in node.get('children', []):
            visit(child)
    for node in report['report']:
        visit(node)
    if set(sites) != set(expected):
        raise ValueError(f'document access coverage mismatch: missing={sorted(set(expected)-set(sites))}, unexpected={sorted(set(sites)-set(expected))}')
    c = Counter()
    for _, name, total, defined in sites.values():
        c[name] += total
        c['defined'] += defined
        c['all'] += total
    return c
def difference(before, after, expected_source=None):
    a=counts(before,expected_source); b=counts(after,expected_source)
    delta={k:b[k]-a[k] for k in set(a)|set(b)}
    if expected_source is not None:
        if any(v < 0 for v in delta.values()):
            raise ValueError("Rules coverage counter decreased")
        delta["sourceVerified"]=True
    return delta

if __name__=='__main__':
    from pathlib import Path
    source=Path(sys.argv[3]).read_text() if len(sys.argv)==4 else None
    print(json.dumps(difference(sys.argv[1],sys.argv[2],source)))
