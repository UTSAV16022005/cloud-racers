"""Compare-and-swap a whole run. Revision includes accepted no-op IDs."""

import json
import sqlite3
from contextlib import closing


class SQLite:
    def __init__(self, path):
        self.path = path
        with closing(sqlite3.connect(path)) as db, db:
            db.execute("CREATE TABLE IF NOT EXISTS runs "
                       "(id TEXT PRIMARY KEY, revision INTEGER, payload TEXT)")

    def load(self, key):
        with closing(sqlite3.connect(self.path)) as db, db:
            row = db.execute("SELECT payload FROM runs WHERE id=?", (key,)).fetchone()
            return json.loads(row[0]) if row else None

    def save(self, item, previous):
        with closing(sqlite3.connect(self.path)) as db, db:
            args = (item["revision"], json.dumps(item), item["state"]["run_id"])
            if previous is None:
                result = db.execute("INSERT OR IGNORE INTO runs(revision,payload,id) VALUES(?,?,?)", args)
            else:
                result = db.execute("UPDATE runs SET revision=?,payload=? WHERE id=? AND revision=?",
                                    (*args, previous))
            return result.rowcount == 1


class Dynamo:
    def __init__(self, table):
        self.table = table

    def load(self, key):
        row = self.table.get_item(Key={"run_id": key}, ConsistentRead=True).get("Item")
        return json.loads(row["payload"]) if row else None

    def save(self, item, previous):
        state = item["state"]
        row = dict(run_id=state["run_id"], version=state["version"], status=state["status"],
                   revision=item["revision"], payload=json.dumps(item, separators=(",", ":")))
        if "expires_at" in state:
            row["expires_at"] = state["expires_at"]
        condition = dict(ConditionExpression="attribute_not_exists(run_id)")
        if previous is not None:
            condition = dict(ConditionExpression="revision = :old AND #v = :version",
                             ExpressionAttributeNames={"#v": "version"},
                             ExpressionAttributeValues={":old": previous, ":version": item["prior_version"]})
        try:
            self.table.put_item(Item=row, **condition)
            return True
        except self.table.meta.client.exceptions.ConditionalCheckFailedException:
            return False
