from unittest import TestCase
from monitor import Monitor, replay


class Policy(TestCase):
    def trace(self, readings):
        device = Monitor()
        return [device.update(t, x) for t, x in enumerate(readings)]

    def test_spike_and_boundary(self):
        self.assertEqual(self.trace([145, 100]), ["watch", "normal"])

    def test_one_incident(self):
        self.assertEqual(self.trace([110]*4+[90, 70]),
                         ["watch", "watch", "open", "active", "active", "resolved"])

    def test_missing_is_not_recovery(self):
        self.assertEqual(self.trace([130]*3+[40, None, 40])[-1], "active")

    def test_gap(self):
        m = Monitor()
        for t in (1, 2, 4):
            self.assertEqual(m.update(t, 140), "watch")

    def test_order_and_values(self):
        m = Monitor()
        m.update(1, 20)
        for t, x in [(1, 5), (2, -1), (2, float("nan"))]:
            with self.assertRaises(ValueError):
                m.update(t, x)

    def test_isolation(self):
        rows = [dict(device=name, minute=t, ms="140") for t,name in enumerate("aab")]
        self.assertNotIn("open", [s for _,_,s in replay(rows)])
