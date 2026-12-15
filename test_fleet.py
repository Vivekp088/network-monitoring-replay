import unittest
import tempfile
from pathlib import Path
from dashboard import create_app
from fleet import connect, fixture, ingest, snapshot


class Fleet(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.path = Path(folder.name)/'test.sqlite'
        self.db = connect(self.path)
        self.addCleanup(self.db.close)
        ingest(self.db, reversed(list(fixture())))

    def test_fleet(self):
        s = snapshot(self.db)
        self.assertEqual(len(s['devices']),64)
        self.assertEqual(len(s['events']),5)
        self.assertEqual([e['device'] for e in s['active']],['edge-04'])

    def test_invalid_batch(self):
        row = next(fixture()) | {'minute':10}
        with self.assertRaises(ValueError):
            ingest(self.db,[row,row | {'minute':11, 'ms':-2}])
        self.assertEqual(self.db.execute('SELECT count(*) FROM readings').fetchone()[0],512)

    def test_unknown_keeps_incident(self):
        row = dict(device='edge-04',minute=9,expected='up',observed='unknown',ms='')
        ingest(self.db,[row])
        self.assertTrue(snapshot(self.db)['active'])
        ingest(self.db,[row | {'minute':10,'observed':'up','ms':25}])
        self.assertFalse(snapshot(self.db)['active'])

    def test_dashboard_and_api(self):
        client = create_app(self.path).test_client()
        self.assertIn(b'64 devices',client.get('/').data)
        self.assertEqual(len(client.get('/api/status').json['active']),1)
