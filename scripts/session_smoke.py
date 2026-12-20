"""Exercise a fresh 24-hour simulation without logging any operator or field credential."""
from urllib.request import Request, urlopen
from urllib.error import HTTPError
import json
import argparse
from scripts.fixtures import read


def exercise(base):
    def call(path, data=None, token=None, expected=200):
        headers={"Content-Type":"application/json"}
        if token:
            headers["Authorization"]="Bearer "+token
        try:
            response=urlopen(Request(base.rstrip("/")+"/sessions"+path,
                data=json.dumps(data).encode() if data else None,headers=headers),timeout=20)
        except HTTPError as exc:
            response=exc
        with response:
            assert response.status==expected,(path.split('/')[-1][:6],response.status,expected)
            return json.loads(response.read())
    state=call("",read("scenario"),expected=201)
    creds=state.pop("keys")
    route="/"+state["run_id"]
    op=creds["operator"]
    print("Session",state["run_id"])
    for n,event in enumerate(read("events"),1):
        actor=creds["C"] if event["type"]=="ACK" else op
        state=call(route+"/events",event,actor)
        assert state["version"]==n+1
        print(event["type"],state["version"],state["status"])
        if n==1:
            assert call(route,token=creds["C"])["slot"]["start_min"]==45
            call(route+"/events",event,creds["B"],403)
        if n==3:
            assert call(route+"/events",event,op)==state
            assert call(route,token=creds["C"])["slot"] is None
            stale=dict(read("events")[5],event_id="old",expected_version=2,at_min=45)
            conflict=call(route+"/events",stale,creds["C"],409)
            assert conflict["current"]["version"]==4 and "fields" not in conflict["current"]
            options=call(route+"/options",token=op)["ranges"]
            assert next(r for r in options if r["until"]==105)["plans"]["optimised"]["points"]==8
            assert next(r for r in options if r["first"]==106)["plans"]["optimised"]["points"]==5
        if n==5:
            assert call(route,token=creds["C"])["slot"]["start_min"]==90
        if n==6:
            assert state["acknowledged"] and state["field"]["done_min"]==0
    result=call(route,token=op)
    assert result["status"]=="CLOSED" and result["version"]==9
    assert result["metrics"]["confirmed"]=={"points":8,"completed":3}
    assert result["metrics"]["baseline"]=={"points":4,"completed":2}
    assert len(result["activity"])==8
    print("PASS")


if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("base",nargs="?",default="http://127.0.0.1:8765")
    exercise(parser.parse_args().base)
