"""Replay one synthetic latency sample per minute, with independent state per device."""
from dataclasses import dataclass
from math import isfinite
import csv
from pathlib import Path


@dataclass
class Monitor:
    active: bool = False
    high: int = 0
    low: int = 0
    last: int = -1

    def update(self, minute, ms, limit=100):
        if not isinstance(minute, int) or minute <= self.last:
            raise ValueError("Minutes must increase")
        if not isfinite(limit) or limit <= 0:
            raise ValueError("Expected a positive threshold")
        if ms is not None and (not isfinite(ms) or ms < 0):
            raise ValueError("Invalid latency")
        if minute != self.last + 1 or ms is None:
            self.high = self.low = 0
        self.last = minute
        if ms is None:
            return "missing"
        self.high = self.high + 1 if ms > limit else 0
        self.low = self.low + 1 if ms <= limit else 0
        if self.high >= 3 and not self.active:
            self.active = True
            return "open"
        if self.active and self.low >= 2:
            self.active = False
            return "resolved"
        return "active" if self.active else "watch" if self.high else "normal"


def replay(rows):
    devices = {}
    for row in rows:
        name = row["device"]
        monitor = devices.setdefault(name, Monitor())
        value = float(row["ms"]) if row["ms"] else None
        yield name, row["minute"], monitor.update(int(row["minute"]), value)


if __name__ == "__main__":
    with Path(__file__).with_name("samples.csv").open() as stream:
        for event in replay(csv.DictReader(stream)):
            print(*event)
