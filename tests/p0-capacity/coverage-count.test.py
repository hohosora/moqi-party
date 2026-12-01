"""Synthetic coverage regression for document get vs map.get; no Firebase."""
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest

spec=importlib.util.spec_from_file_location('coverage_count',Path(__file__).with_name('coverage-count.py'))
meter=importlib.util.module_from_spec(spec)
spec.loader.exec_module(meter)

class Coverage(unittest.TestCase):
    def test_map_get_is_not_a_document_access(self):
        source="d.get('maxPlayers',20); get(path); existsAfter(path);"
        def node(offset,count):
            return {'sourcePosition':{'currentOffset':offset,'endOffset':offset+3},'values':[{'count':count,'value':{'boolValue':True}}]}
        report={'rules':{'files':[{'content':source}]},'report':[node(source.index('get('),99),node(source.index('get(path)'),3),node(source.index('existsAfter('),2)]}
        with tempfile.TemporaryDirectory() as d:
            path=Path(d)/'coverage.json'
            path.write_text(json.dumps(report))
            c=meter.counts(path)
            self.assertEqual(c['all'],5)
            self.assertEqual(c['get'],3)
            self.assertEqual(c['existsAfter'],2)
            report['report'].pop()
            path.write_text(json.dumps(report))
            with self.assertRaises(ValueError):
                meter.counts(path)

    def test_p1_source_and_nonnegative_delta(self):
        source="get(path);"
        def report(n, text=source):
            return {'rules':{'files':[{'content':text}]},'report':[{'sourcePosition':{'currentOffset':0,'endOffset':3},'values':[{'count':n,'value':{'boolValue':True}}]}]}
        with tempfile.TemporaryDirectory() as d:
            a,b=Path(d)/'a.json',Path(d)/'b.json'
            a.write_text(json.dumps(report(1))); b.write_text(json.dumps(report(3)))
            self.assertEqual(meter.difference(a,b,source),{'all':2,'get':2,'defined':2,'sourceVerified':True})
            with self.assertRaises(ValueError): meter.difference(a,b,'exists(path);')
            with self.assertRaises(ValueError): meter.difference(b,a,source)
            broken=report(3); broken['rules']['files'].append({'content':source})
            b.write_text(json.dumps(broken))
            with self.assertRaises(ValueError): meter.difference(a,b,source)

if __name__=='__main__': unittest.main()
