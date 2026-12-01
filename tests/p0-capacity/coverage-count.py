"""Summarize evaluations at the innermost source node for each document access."""
import json
import re
import sys
from collections import Counter

def counts(path):
    with open(path) as stream:
        report = json.load(stream)
    source = report['rules']['files'][0]['content']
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
if __name__=='__main__':
    a=counts(sys.argv[1]); b=counts(sys.argv[2])
    print(json.dumps({k:b[k]-a[k] for k in b}))
