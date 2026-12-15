"""Import offline poller exports and produce a transactional incident journal."""
import argparse
import csv
import json
import re
import sqlite3
from monitor import Monitor


def connect(path):
    db = sqlite3.connect(path, isolation_level='IMMEDIATE')
    db.row_factory = sqlite3.Row
    db.executescript("""
      CREATE TABLE IF NOT EXISTS readings(
        device TEXT, minute INTEGER, expected TEXT, observed TEXT, ms REAL,
        PRIMARY KEY(device, minute));
      CREATE TABLE IF NOT EXISTS journal(
        device TEXT, minute INTEGER, kind TEXT, action TEXT,
        PRIMARY KEY(device, minute, kind));
    """)
    return db


def ingest(db, rows):
    with db:
        db.execute("BEGIN IMMEDIATE")
        for row in rows:
            name, minute = row['device'], int(row['minute'])
            expected, observed = row['expected'], row['observed']
            if not re.fullmatch('[A-Za-z0-9_-]{1,40}', name) or minute < 0:
                raise ValueError('Invalid label or timestamp')
            if expected not in ('up', 'down') or observed not in ('up', 'down', 'unknown'):
                raise ValueError('Invalid operating state')
            ms = float(row['ms']) if row['ms'] != '' else None
            if ms is not None and observed != 'up':
                raise ValueError('Only reachable devices have latency')
            Monitor().update(minute, ms)
            db.execute('INSERT INTO readings VALUES (?,?,?,?,?)',
                       (name, minute, expected, observed, ms))
        # Rebuild in chronological order so delayed exports give the same result.
        db.execute('DELETE FROM journal')
        devices = {}
        faults = set()
        for name, minute, expected, observed, ms in db.execute(
                'SELECT * FROM readings ORDER BY device, minute'):
            event = devices.setdefault(name, Monitor()).update(minute, ms)
            if event in ('open','resolved'):
                db.execute("INSERT INTO journal VALUES (?,?,'latency',?)", (name,minute,event))
            if observed == 'unknown':
                continue
            if (observed != expected) != (name in faults):
                action = 'open' if observed != expected else 'resolved'
                if action == 'open':
                    faults.add(name)
                else:
                    faults.remove(name)
                db.execute("INSERT INTO journal VALUES (?,?,'availability',?)", (name,minute,action))


def fixture():
    for index in range(1,65):
        for t in range(8):
            observed = 'down' if index == 2 and 2 <= t <= 4 else 'up'
            if index == 3 and t == 7:
                observed = 'unknown'
            if index == 4 and t >= 6:
                observed = 'down'
            latency = [38,148,42,119,132,143,98,74][t] if index == 1 else 20 + index % 30
            yield dict(device=f'edge-{index:02}', minute=t, expected='up',
                       observed=observed, ms=latency if observed == 'up' else '')


def snapshot(db):
    devices = [dict(r) for r in db.execute("""
      SELECT r.* FROM readings r JOIN (SELECT device,max(minute) minute FROM readings GROUP BY device)
      USING(device,minute) ORDER BY device""")]
    events = [dict(r) for r in db.execute('SELECT * FROM journal ORDER BY minute DESC,device,kind')]
    latest = {}
    for event in events:
        latest.setdefault((event['device'],event['kind']),event)
    return dict(devices=devices,events=events,active=[e for e in latest.values() if e['action']=='open'])


if __name__ == '__main__':
    cli = argparse.ArgumentParser()
    cli.add_argument('--db', default='fleet.sqlite')
    cli.add_argument('--csv', help='Normalized SNMP poller CSV. Without this, load the 64-device fixture.')
    args = cli.parse_args()
    db = connect(args.db)
    if args.csv:
        with open(args.csv, newline='') as stream:
            ingest(db, csv.DictReader(stream))
    else:
        ingest(db, fixture())
    print(json.dumps(snapshot(db)['active'], indent=2))
