# Usage: JIRA_BASE=https://<site>.atlassian.net JIRA_PROJECT=<KEY> JIRA_EMAIL=<you> JIRA_TOKEN=<api token> python3 demo/seed.py
# Seeds the demo project with realistic decision threads for Decision Trail demos.
import json, subprocess, sys
import os
BASE=os.environ.get("JIRA_BASE","https://neqro-dev.atlassian.net")+"/rest/api/3"
PROJECT=os.environ.get("JIRA_PROJECT","KAN")
def adf(t): return {"type":"doc","version":1,"content":[{"type":"paragraph","content":[{"type":"text","text":p}]} for p in t.split("\n\n")]}
def call(method, path, body):
    auth=["-u",os.environ["JIRA_EMAIL"]+":"+os.environ["JIRA_TOKEN"]] if os.environ.get("JIRA_TOKEN") else []
    r=subprocess.run(["curl","-s",*auth,"-X",method,"-H","Content-Type: application/json",BASE+path,"-d",json.dumps(body)],capture_output=True,text=True)
    return json.loads(r.stdout or "{}")
ISSUES=[
 ("Story","Choose payment provider for EU checkout","We need a payment provider for the EU launch. Options on the table: Stripe, Adyen and Mollie.",
  ["Should we consider Mollie? Fees are lower for iDEAL payments in the Netherlands.",
   "After the pricing call we decided to go with Adyen for EU checkout. Stripe was rejected because of the SCA retry limits in our volume tier.",
   "Approved by finance on Nov 18. Adyen contract owner is the Payments Platform team."]),
 ("Task","Idempotency keys for refund API","Duplicate refunds happened twice in October when clients retried on timeout.",
  ["Option A is a Redis TTL cache, option B is a Postgres unique constraint.",
   "Decision: we will use a Postgres unique constraint on (merchant_id, idempotency_key) with a 24h retention job. Redis was rejected because a cache flush would reopen the duplicate window."]),
 ("Story","Currency rounding rules for invoices","Invoices in JPY and KWD show wrong totals because we round every line item.",
  ["We agreed to round only the invoice total using banker's rounding, and keep line items at full precision.",
   "Finance approved the rounding change. It ships with the December invoice run."]),
 ("Task","Webhook retry policy","Merchants complain that failed webhooks are retried for too long and flood their logs.",
  ["What if we cap retries at 5?",
   "We settled on exponential backoff with 8 attempts over 24 hours, then the event moves to a dead letter queue that merchants can replay from the dashboard."]),
 ("Task","Fraud scoring threshold for card payments","Chargebacks rose 0.3 points after the Black Friday campaign.",
  ["Going with a block threshold of 85 and manual review between 70 and 85. Anything under 70 auto-approves.",
   "Rejected the vendor default of 60 because it blocked 4% of good customers in the A/B test."]),
 ("Story","Settlement report export format","Merchants want to import settlement reports into their accounting tools.",
  ["We decided to ship CSV first and add the camt.053 format in Q1. PDF export was rejected as low value."]),
 ("Task","Deprecate v1 payments API","v1 still receives 6% of traffic from 40 merchants.",
  ["Agreed to sunset v1 on March 31, 2027 with email notices at 90, 30 and 7 days.",
   "Approved by the API council. Exceptions require a VP sign-off."]),
]
for typ,summary,desc,comments in ISSUES:
    r=call("POST","/issue",{"fields":{"project":{"key":PROJECT},"issuetype":{"name":typ},"summary":summary,"description":adf(desc),"labels":["decision-trail-demo"]}})
    key=r.get("key"); print(key or r); 
    if not key: continue
    for c in comments: call("POST",f"/issue/{key}/comment",{"body":adf(c)})
