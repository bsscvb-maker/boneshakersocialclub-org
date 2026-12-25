#!/usr/bin/env python3
"""Read-only Google Monitoring -> private OneRoad Sheets snapshot.
Interactive, bounded session only. No service account keys, billing changes, IAM
changes, Firebase document operations, or token persistence. No background mode.
"""
import argparse
import datetime as dt
import json
import subprocess
import time
import urllib.error
import urllib.parse
import urllib.request
from zoneinfo import ZoneInfo

PROJECT = "bssc-members-portal"
SHEETS_QUOTA_PROJECT = "bssc-management-portal"
ACCOUNT = "bsscvb@boneshakerssocialclub.com"
TAB = "Firebase Usage Relay"
HEADERS = ["schema","source","project","quota_day","checked_at","through_at",
           "reads","writes","deletes","storage_bytes","egress_bytes",
           "reads_latest","writes_latest","deletes_latest","storage_latest"]
METRICS = {"reads":"document/read_ops_count","writes":"document/write_ops_count",
           "deletes":"document/delete_ops_count","storage":"storage/data_and_index_storage_bytes"}
GCP = "https://monitoring.googleapis.com/v3/projects/" + PROJECT + "/timeSeries"
SHEETS = "https://sheets.googleapis.com/v4/spreadsheets/"
PACIFIC = ZoneInfo("America/Los_Angeles")
UTC = dt.timezone.utc

def iso(t):
    return t.astimezone(UTC).isoformat(timespec="seconds").replace("+00:00","Z")

def parse_date(x):
    return dt.datetime.fromisoformat(x.replace("Z","+00:00")).astimezone(UTC)

def token():
    active = subprocess.check_output(["gcloud","auth","list","--filter=status:ACTIVE","--format=value(account)"], text=True).strip()
    if active != ACCOUNT:
        raise RuntimeError("Wrong Google account; sign in as the BSSC Web Administrator")
    return subprocess.check_output(["gcloud","auth","print-access-token"], text=True).strip()

def request(url, access, *, quota=None, method="GET", payload=None):
    h={"Authorization":"Bearer "+access}
    if quota: h["x-goog-user-project"]=quota
    if payload is not None: h["Content-Type"]="application/json"
    r=urllib.request.Request(url,headers=h,method=method,
        data=None if payload is None else json.dumps(payload).encode())
    # Never print authorization or raw API response bodies.
    try:
        with urllib.request.urlopen(r,timeout=30) as result:
            return json.load(result)
    except urllib.error.HTTPError as exc:
        raise RuntimeError("Google API HTTP "+str(exc.code)+"; no unverified snapshot was written") from None

def summarize(series, metric, start, end):
    points={}
    for item in series:
        resource=item.get("resource",{})
        labels=resource.get("labels",{})
        if resource.get("type")!="firestore.googleapis.com/Database" or labels.get("project_id")!=PROJECT or labels.get("database_id")!="(default)" or labels.get("location")!="us-east4":
            raise ValueError("Unexpected monitoring resource")
        if item.get("metric",{}).get("type")!="firestore.googleapis.com/"+METRICS[metric]:
            raise ValueError("Unexpected monitoring metric")
        keys=tuple(sorted(item["metric"].get("labels",{}).items()))
        for point in item.get("points",[]):
            interval=point["interval"]; at=parse_date(interval["endTime"])
            if not start < at <= end: continue
            origin=parse_date(interval["startTime"]) if interval.get("startTime") else None
            if metric!="storage" and (origin is None or origin<start or origin>=at):
                raise ValueError("Unverified daily interval")
            value=int(point["value"]["int64Value"])
            if value<0: raise ValueError("Negative provider metric")
            key=(keys,origin,at)
            if key in points and points[key]!=value: raise ValueError("Conflicting metric points")
            points[key]=value
    if not points: return None,None
    latest=max(k[2] for k in points)
    if metric=="storage":
        values=[v for k,v in points.items() if k[2]==latest]
        if len(values)!=1: raise ValueError("Ambiguous storage sample")
        return values[0],iso(latest)
    return sum(points.values()),iso(latest)

def read_metric(access, metric, start, end):
    if end<=start: return None,None
    params={"filter":'metric.type = "firestore.googleapis.com/'+METRICS[metric]+'" AND resource.type = "firestore.googleapis.com/Database" AND resource.labels.database_id = "(default)" AND resource.labels.location = "us-east4"',
            "interval.startTime":iso(start),"interval.endTime":iso(end),"view":"FULL","pageSize":"10000"}
    series=[]
    for _ in range(10):
        response=request(GCP+"?"+urllib.parse.urlencode(params),access)
        if response.get("executionErrors") or response.get("unreachable"): raise RuntimeError("Incomplete provider response")
        series.extend(response.get("timeSeries",[]))
        if not response.get("nextPageToken"): return summarize(series,metric,start,end)
        params["pageToken"]=response["nextPageToken"]
    raise RuntimeError("Provider page limit exceeded")

def snapshot(access, now):
    start=now.astimezone(PACIFIC).replace(hour=0,minute=0,second=0,microsecond=0).astimezone(UTC)
    through=now-dt.timedelta(minutes=5)
    if through<=start: raise RuntimeError("Waiting for the new Pacific quota day")
    values={}; observed={}
    for metric in METRICS:
        begin=now-dt.timedelta(minutes=20) if metric=="storage" else start
        values[metric],observed[metric]=read_metric(access,metric,begin,through)
    # Absent data remain blank. No supported Firestore outbound quota metric was found.
    return ["oneroad-relay-v1","cloud-monitoring",PROJECT,now.astimezone(PACIFIC).date().isoformat(),iso(now),iso(through),
            values["reads"],values["writes"],values["deletes"],values["storage"],None,
            observed["reads"],observed["writes"],observed["deletes"],observed["storage"]]

def sheet_url(sheet_id,suffix=""):
    if not sheet_id or not all(c.isalnum() or c in "-_" for c in sheet_id):
        raise ValueError("Invalid private spreadsheet ID")
    return SHEETS+sheet_id+suffix

def relay_range(sheet_id,a1):
    return sheet_url(sheet_id,"/values/"+urllib.parse.quote("'"+TAB+"'!"+a1,safe=""))

def initialize(access,sheet_id):
    metadata=request(sheet_url(sheet_id,"?fields=spreadsheetId,properties(title),sheets(properties(sheetId,title,gridProperties) )".replace(" ","")),access,quota=SHEETS_QUOTA_PROJECT)
    if not metadata["properties"]["title"].startswith("BSSC OneRoad"):
        raise RuntimeError("Target is not the private OneRoad journal")
    tabs=[x["properties"] for x in metadata["sheets"] if x["properties"]["title"]==TAB]
    if not tabs:
        result=request(sheet_url(sheet_id,":batchUpdate"),access,quota=SHEETS_QUOTA_PROJECT,method="POST",payload={"requests":[{"addSheet":{"properties":{"title":TAB,"gridProperties":{"rowCount":10,"columnCount":len(HEADERS),"frozenRowCount":1}}}}]})
        tab_id=result["replies"][0]["addSheet"]["properties"]["sheetId"]
        header={"values":[{"userEnteredValue":{"stringValue":v},"userEnteredFormat":{"backgroundColor":{"red":.9,"green":.9,"blue":.9},"textFormat":{"bold":True}}} for v in HEADERS]}
        request(sheet_url(sheet_id,":batchUpdate"),access,quota=SHEETS_QUOTA_PROJECT,method="POST",payload={"requests":[{"updateCells":{"range":{"sheetId":tab_id,"startRowIndex":0,"endRowIndex":1,"startColumnIndex":0,"endColumnIndex":len(HEADERS)},"rows":[header],"fields":"userEnteredValue,userEnteredFormat"}},{"autoResizeDimensions":{"dimensions":{"sheetId":tab_id,"dimension":"COLUMNS","startIndex":0,"endIndex":len(HEADERS)}}}]})
    else:
        vals=request(relay_range(sheet_id,"A1:O1"),access,quota=SHEETS_QUOTA_PROJECT).get("values",[])
        if vals!=[HEADERS]:
            raise RuntimeError("Existing relay header differs; refusal to overwrite")
    return True

def publish(access,sheet_id,row):
    body={"range":"'"+TAB+"'!A2:O2","majorDimension":"ROWS","values":[["" if v is None else v for v in row]]}
    result=request(relay_range(sheet_id,"A2:O2")+"?valueInputOption=RAW",access,quota=SHEETS_QUOTA_PROJECT,method="PUT",payload=body)
    if result.get("updatedRows")!=1: raise RuntimeError("Relay snapshot write not verified")
    check=request(relay_range(sheet_id,"A2:O2")+"?valueRenderOption=UNFORMATTED_VALUE",access,quota=SHEETS_QUOTA_PROJECT).get("values",[])
    if not check: raise RuntimeError("Relay readback missing")
    actual=check[0]+[""]*(len(row)-len(check[0]))
    if actual!=body["values"][0]: raise RuntimeError("Relay readback mismatch")
    print("OneRoad private relay verified:",row[4],"reads",row[6],"writes",row[7],"deletes",row[8],"storage bytes",row[9],"transfer",row[10],flush=True)

def main():
    a=argparse.ArgumentParser(description=__doc__)
    a.add_argument("--spreadsheet",required=True)
    a.add_argument("--watch-minutes",type=int,default=0,choices=range(0,31),metavar="0..30",help="Interactive session only; 0=one snapshot")
    args=a.parse_args()
    access=token()
    # Validate provider access before any private journal write.
    row=snapshot(access,dt.datetime.now(UTC)); initialize(access,args.spreadsheet); publish(access,args.spreadsheet,row)
    deadline=time.monotonic()+args.watch_minutes*60
    while time.monotonic()+300<deadline:
        time.sleep(300)
        access=token()
        row=snapshot(access,dt.datetime.now(UTC)); publish(access,args.spreadsheet,row)
    print("OneRoad relay session ended. The dashboard will mark the last reading stale automatically.",flush=True)

if __name__=="__main__":
    try: main()
    except (Exception,KeyboardInterrupt) as exc:
        print("OneRoad relay stopped:",str(exc),flush=True)
        raise SystemExit(1)
