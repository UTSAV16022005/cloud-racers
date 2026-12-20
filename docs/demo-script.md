# Raat Paani demo narration

## 00:00 · Title

One pump, four fields, and just three hours of power. Who gets the next turn if the lights go out?

## 00:08 · Plan

This is Raat Paani, a scheduling tool for a shared irrigation pump. Our example runs from eight to eleven at night.

## 00:16 · Weather

The four degree forecast is simulated. The coordinator supplies each duration, deadline and priority. The weather never sets those values.

## 00:26 · Fields

Field A needs forty five minutes by eight forty five. Field B needs seventy five minutes. C and D each need thirty.

## 00:35 · Timeline

All four turns fit when we start with A, then serve C and D before B. The operator approves the plan.

## 00:43 · Before

At eight forty five, the operator records all forty five minutes for A. Then the power fails.

## 00:51 · Paused

Raat Paani freezes confirmed work and cancels the old instructions. Even after a refresh, the pump stays paused.

## 00:59 · Restored

Power returns at nine thirty. With ninety minutes left, the scheduler checks every feasible order against the original deadlines.

## 01:09 · Defer

C and D can finish by ten thirty. That leaves thirty minutes, too little for B. The operator approves this revision.

## 01:17 · Phone

On a phone, the farmer sees the new time for field C, from nine thirty to ten. The message is available in English and Hindi.

## 01:27 · Receipt

The farmer confirms receipt. Notice that work recorded is still zero. Only the operator can record completed minutes in this workflow.

## 01:37 · AWS

We also ran the same sequence on our Mumbai deployment. API Gateway invokes one Python Lambda. Each run is saved as a single DynamoDB item.

## 01:48 · Logs

CloudWatch shows the power cut at version four. A retry returns version four again. An old confirmation is rejected with a conflict.

## 01:57 · DynamoDB

The same run closes at version nine. A conditional write protects the saved version when two updates arrive together.

## 02:06 · Score

Compare both plans after the outage. First come finishes A and B for four points. The revised plan finishes A, C and D for eight.

## 02:16 · Limits

These points measure the team's chosen priorities. They cannot tell us how much water, money or crop yield a farmer saves.

## 02:25 · Credits

Raat Paani helps a coordinator explain who goes next and who must wait. Built by Cloud Racers for AWS Winter Hacks.
