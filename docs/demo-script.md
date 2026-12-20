# Raat Paani demo narration

## 00:00 · Title

Imagine walking to a shared pump on a cold December night. You arrive on time. The electricity is gone.

## 00:08 · Problem

Should you wait in the cold, or go home? Raat Paani gives the operator and each farmer the same answer.

## 00:15 · Plan

Four fields share three hours of electricity. This winter night is simulated. The coordinator sets deadlines and priorities.

## 00:24 · Original

We approve the schedule. Field A finishes its forty five minutes. Field C is due to start right now.

## 00:33 · Cut

The power fails. Watch the farmer's phone. The old time disappears, even after a refresh.

## 00:40 · Edge

When should the operator give up on fitting both C and D? Move the slider. At nine forty five, both still fit.

## 00:49 · Late

One minute later, C would miss its deadline. Only D fits. The preview lets us test that decision without sending the wrong instructions.

## 00:59 · Restore

We restore power at nine thirty. Field C can start now. The farmer still sees no start time until the operator approves.

## 01:09 · Phone

The same private link now shows the revised turn. The farmer can read it in English or Hindi and confirm on a separate phone.

## 01:17 · Ack

The operator sees the confirmation. Zero minutes are added. Only recorded work advances the pump clock.

## 01:26 · Score

First come would finish A and B. Our plan finishes A, C and D. That earns eight agreed points instead of four.

## 01:34 · Sweep

We checked every possible whole minute outage after A. The optimiser scored higher in sixty cases, tied in seventy five, and never scored lower.

## 01:44 · AWS

These are live sessions in Mumbai. API Gateway routes requests to Lambda. A conditional write saves the run in DynamoDB.

## 01:53 · Logs

Here is a real retry. CloudWatch shows the same outage at version four. An old confirmation gets a conflict.

## 02:02 · DynamoDB

The same session finishes at version nine. A private farmer link cannot change anyone else's turn.

## 02:09 · End

Try your own outage. Change a deadline. Send a turn to a second phone. See exactly when the plan changes.

## 02:18 · Credits

We are Cloud Racers. We built Raat Paani so a change in the schedule can reach the farmer before the walk.
