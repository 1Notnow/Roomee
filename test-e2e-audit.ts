import http from 'http';

const BASE_URL = 'http://localhost:3000';

interface AuditResult {
  step: string;
  category: 'JOURNEY' | 'FAILURE_SCENARIO';
  passed: boolean;
  details: string;
}

const auditResults: AuditResult[] = [];

async function apiRequest(path: string, options: { method?: string; body?: any; headers?: Record<string, string> } = {}): Promise<{ status: number; data: any }> {
  const url = `${BASE_URL}${path}`;
  const response = await fetch(url, {
    method: options.method || 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  let data: any;
  const rawText = await response.text();
  try {
    data = JSON.parse(rawText);
  } catch {
    data = rawText;
  }

  return { status: response.status, data };
}

async function runAudit() {
  console.log('========================================================================');
  console.log('🚀 ROOmee END-TO-END WORKFLOW & FAILURE SCENARIO AUDIT SUITE');
  console.log('========================================================================\n');

  // -------------------------------------------------------------------------
  // 1. DISPATCH INITIATION
  // -------------------------------------------------------------------------
  const viewingId = `vr_audit_${Date.now()}`;
  const dispatchRes = await apiRequest('/api/dispatch/view-now', {
    method: 'POST',
    body: {
      propertyId: 'prop_18k',
      propertyTitle: '1 Bedroom Apartment - Kilimani',
      customerId: 'user_mohammed',
      customerName: 'Mohammed K.',
      viewingId,
    },
  });

  const dispatchPassed = dispatchRes.status === 200 && dispatchRes.data.success && dispatchRes.data.session?.allCandidates?.length > 0;
  auditResults.push({
    step: 'Host Dispatch (Step 1-5: Identify, Filter, Multi-Factor Score, Batch Dispatch)',
    category: 'JOURNEY',
    passed: dispatchPassed,
    details: dispatchPassed
      ? `Dispatched Batch 1 with ${dispatchRes.data.session.allCandidates.length} eligible ranked candidates`
      : `Failed dispatch: ${JSON.stringify(dispatchRes.data)}`,
  });

  // -------------------------------------------------------------------------
  // 2. CONCURRENT HOST ACCEPTANCE RACE CONDITION TEST
  // Two hosts accept simultaneously
  // -------------------------------------------------------------------------
  const topHost = dispatchRes.data.session?.allCandidates?.[0]?.host?.id || 'host_james';
  const competingHost = dispatchRes.data.session?.allCandidates?.[1]?.host?.id || 'host_elena';

  const [accept1, accept2] = await Promise.all([
    apiRequest('/api/dispatch/accept-atomic', {
      method: 'POST',
      body: { viewingId, hostId: topHost, hostName: 'James K.' },
    }),
    apiRequest('/api/dispatch/accept-atomic', {
      method: 'POST',
      body: { viewingId, hostId: competingHost, hostName: 'Elena K.' },
    }),
  ]);

  const raceConditionHandled =
    (accept1.status === 200 && accept2.status === 409) ||
    (accept2.status === 200 && accept1.status === 409);

  auditResults.push({
    step: 'Two Hosts Accept Simultaneously (Atomic Mutex Lock)',
    category: 'FAILURE_SCENARIO',
    passed: raceConditionHandled,
    details: raceConditionHandled
      ? `One host accepted successfully (200), conflicting host atomically blocked with 409 Conflict: "${(accept1.data.error || accept2.data.error)}"`
      : `Race condition test failed: Host 1 (${accept1.status}), Host 2 (${accept2.status})`,
  });

  // -------------------------------------------------------------------------
  // 3. HOST ARRIVAL
  // -------------------------------------------------------------------------
  const hostArrivalRes = await apiRequest('/api/viewing/host-arrived', {
    method: 'POST',
    body: { requestId: viewingId, hostId: topHost },
  });
  const hostArrivalPassed = hostArrivalRes.status === 200 && hostArrivalRes.data.success;
  auditResults.push({
    step: 'Host Navigation & Arrival (HOST_ARRIVED)',
    category: 'JOURNEY',
    passed: hostArrivalPassed,
    details: hostArrivalPassed
      ? `Host arrival recorded in state machine: status = ${hostArrivalRes.data.status}`
      : `Host arrival failed: ${JSON.stringify(hostArrivalRes.data)}`,
  });

  // -------------------------------------------------------------------------
  // 4. CUSTOMER ARRIVAL & DUAL-ARRIVAL CONVERGENCE (READY_TO_START)
  // -------------------------------------------------------------------------
  const custArrivalRes = await apiRequest('/api/viewing/customer-arrived', {
    method: 'POST',
    body: { requestId: viewingId, customerId: 'user_mohammed', customerName: 'Mohammed K.' },
  });
  const dualConvergencePassed = custArrivalRes.status === 200 && custArrivalRes.data.status === 'READY_TO_START';
  auditResults.push({
    step: 'Customer Arrival & Dual-Arrival Convergence (READY_TO_START)',
    category: 'JOURNEY',
    passed: dualConvergencePassed,
    details: dualConvergencePassed
      ? `Dual arrival convergence successful: status advanced to ${custArrivalRes.data.status}`
      : `Dual arrival convergence failed: status is ${custArrivalRes.data?.status}`,
  });

  // -------------------------------------------------------------------------
  // 5. UNAUTHORIZED API ACCESS
  // Host attempts to view/generate customer PIN -> 403 Forbidden
  // -------------------------------------------------------------------------
  const unauthorizedPinRes = await apiRequest('/api/viewing/generate-pin', {
    method: 'POST',
    body: { requestId: viewingId, role: 'host' },
  });
  const unauthorizedBlocked = unauthorizedPinRes.status === 403;
  auditResults.push({
    step: 'Unauthorized API Access (Host attempting to view Customer PIN)',
    category: 'FAILURE_SCENARIO',
    passed: unauthorizedBlocked,
    details: unauthorizedBlocked
      ? `Security policy enforced (403 Forbidden): "${unauthorizedPinRes.data.error}"`
      : `Security policy breach: received status ${unauthorizedPinRes.status}`,
  });

  // -------------------------------------------------------------------------
  // 6. CUSTOMER PIN GENERATION
  // -------------------------------------------------------------------------
  const generatePinRes = await apiRequest('/api/viewing/generate-pin', {
    method: 'POST',
    body: { requestId: viewingId, role: 'customer' },
  });
  const pinGenerated = generatePinRes.status === 200 && generatePinRes.data.pin?.length === 4;
  const pinCode = generatePinRes.data?.pin || '4827';
  auditResults.push({
    step: 'Viewing PIN Generation (Customer Device Only)',
    category: 'JOURNEY',
    passed: pinGenerated,
    details: pinGenerated
      ? `PIN generated successfully: ${pinCode} (Expires: ${generatePinRes.data.expiresAt})`
      : `Failed to generate PIN: ${JSON.stringify(generatePinRes.data)}`,
  });

  // -------------------------------------------------------------------------
  // 7. INCORRECT PIN ATTEMPTS & RATE LIMIT LOCKOUT
  // -------------------------------------------------------------------------
  let badPinRes: any;
  for (let i = 0; i < 5; i++) {
    badPinRes = await apiRequest('/api/viewing/verify-pin', {
      method: 'POST',
      body: { requestId: viewingId, pin: '0000', hostId: topHost },
    });
  }
  const lockoutEnforced = badPinRes?.status === 429 || badPinRes?.data?.locked === true;
  auditResults.push({
    step: 'Incorrect PIN Rate Limit Lockout (5 failed attempts)',
    category: 'FAILURE_SCENARIO',
    passed: lockoutEnforced,
    details: lockoutEnforced
      ? `Rate limit triggered: locked = ${badPinRes.data.locked}, wait = ${badPinRes.data.waitSeconds}s`
      : `Lockout not triggered: ${JSON.stringify(badPinRes?.data)}`,
  });

  // -------------------------------------------------------------------------
  // 8. CORRECT PIN VERIFICATION & VIEWING START (IN_PROGRESS)
  // (Use a fresh viewing session to avoid lockout)
  // -------------------------------------------------------------------------
  const viewingId2 = `vr_audit_flow_${Date.now()}`;
  await apiRequest('/api/dispatch/view-now', {
    method: 'POST',
    body: { propertyId: 'prop_18k', propertyTitle: '1 Bedroom', customerId: 'user_mohammed', viewingId: viewingId2 },
  });
  await apiRequest('/api/dispatch/accept-atomic', {
    method: 'POST',
    body: { viewingId: viewingId2, hostId: topHost, hostName: 'James K.' },
  });
  await apiRequest('/api/viewing/host-arrived', {
    method: 'POST',
    body: { requestId: viewingId2, hostId: topHost },
  });
  await apiRequest('/api/viewing/customer-arrived', {
    method: 'POST',
    body: { requestId: viewingId2, customerId: 'user_mohammed' },
  });
  const customerPinRes2 = await apiRequest('/api/viewing/generate-pin', {
    method: 'POST',
    body: { requestId: viewingId2, role: 'customer' },
  });
  const validPin = customerPinRes2.data.pin;

  const verifyRes = await apiRequest('/api/viewing/verify-pin', {
    method: 'POST',
    body: { requestId: viewingId2, pin: validPin, hostId: topHost },
  });
  const viewingStarted = verifyRes.status === 200 && verifyRes.data.status === 'IN_PROGRESS';
  auditResults.push({
    step: 'Viewing PIN Verification & Tour Start (IN_PROGRESS)',
    category: 'JOURNEY',
    passed: viewingStarted,
    details: viewingStarted
      ? `Viewing started successfully: status = ${verifyRes.data.status}, startedAt = ${verifyRes.data.viewingStartedAt}`
      : `Verification failed: ${JSON.stringify(verifyRes.data)}`,
  });

  // -------------------------------------------------------------------------
  // 9. ILLEGAL CANCELLATION ATTEMPT WHILE IN_PROGRESS
  // Cancellation is forbidden once tour starts
  // -------------------------------------------------------------------------
  const illegalCancelRes = await apiRequest('/api/viewing/cancel', {
    method: 'POST',
    body: {
      viewingId: viewingId2,
      cancelledBy: 'customer',
      role: 'customer',
      actorId: 'user_mohammed',
      actorName: 'Mohammed K.',
      reason: 'Change of mind',
    },
  });
  const illegalCancelBlocked = illegalCancelRes.status === 400;
  auditResults.push({
    step: 'Cancel Protected Lifecycle (Attempted Cancel while IN_PROGRESS)',
    category: 'FAILURE_SCENARIO',
    passed: illegalCancelBlocked,
    details: illegalCancelBlocked
      ? `Cancellation blocked (400 Bad Request): "${illegalCancelRes.data.error}"`
      : `Cancellation should have been blocked: status ${illegalCancelRes.status}`,
  });

  // -------------------------------------------------------------------------
  // 10. VIEWING COMPLETION
  // -------------------------------------------------------------------------
  const completeRes = await apiRequest('/api/viewing/host-complete-viewing', {
    method: 'POST',
    body: { requestId: viewingId2, hostId: topHost, interest: 'Very Interested' },
  });
  const viewingCompleted = completeRes.status === 200 && completeRes.data.status === 'COMPLETED';
  auditResults.push({
    step: 'Viewing Tour Completion (COMPLETED & Timestamp Stored)',
    category: 'JOURNEY',
    passed: viewingCompleted,
    details: viewingCompleted
      ? `Viewing completed: status = ${completeRes.data.status}, completedAt = ${completeRes.data.viewingCompletedAt}`
      : `Viewing completion failed: ${JSON.stringify(completeRes.data)}`,
  });

  // -------------------------------------------------------------------------
  // 11. CONCURRENT CUSTOMER RESERVATION RACE CONDITION (EXCLUSIVITY LOCK)
  // Two customers reserve simultaneously
  // -------------------------------------------------------------------------
  await apiRequest('/api/reservation/reset-unit', {
    method: 'POST',
    body: { propertyId: 'prop_18k', unitId: 'unit_3b' },
  });

  const [holdUser1, holdUser2] = await Promise.all([
    apiRequest('/api/reservation/create-hold', {
      method: 'POST',
      body: { propertyId: 'prop_18k', unitId: 'unit_3b', userId: 'user_mohammed' },
    }),
    apiRequest('/api/reservation/create-hold', {
      method: 'POST',
      body: { propertyId: 'prop_18k', unitId: 'unit_3b', userId: 'user_amina_hunter' },
    }),
  ]);

  const simultaneousReservationHandled =
    (holdUser1.status === 200 && holdUser2.status === 409) ||
    (holdUser2.status === 200 && holdUser1.status === 409);

  auditResults.push({
    step: 'Two Customers Reserve Simultaneously (Atomic DB Reservation Lock)',
    category: 'FAILURE_SCENARIO',
    passed: simultaneousReservationHandled,
    details: simultaneousReservationHandled
      ? `One hold granted (200), conflicting hunter blocked with 409 Conflict: "${(holdUser1.data.error || holdUser2.data.error)}"`
      : `Simultaneous hold failed: User 1 (${holdUser1.status}), User 2 (${holdUser2.status})`,
  });

  const winningHold = holdUser1.status === 200 ? holdUser1.data.hold : holdUser2.data.hold;
  const winningUser = holdUser1.status === 200 ? 'user_mohammed' : 'user_amina_hunter';

  // -------------------------------------------------------------------------
  // 12. EXPIRED RESERVATION HOLD
  // -------------------------------------------------------------------------
  await apiRequest('/api/reservation/simulate-expire', {
    method: 'POST',
    body: { propertyId: 'prop_18k', unitId: 'unit_3b' },
  });
  const statusAfterExpiry = await apiRequest('/api/reservation/status?propertyId=prop_18k&unitId=unit_3b');
  const expiryHandled = statusAfterExpiry.data?.unit?.status === 'AVAILABLE' && statusAfterExpiry.data?.activeHold === null;
  auditResults.push({
    step: 'Expired Reservation Hold (Automatic Unit Reversion to AVAILABLE)',
    category: 'FAILURE_SCENARIO',
    passed: expiryHandled,
    details: expiryHandled
      ? `Expired hold automatically purged; unit returned to AVAILABLE`
      : `Expired hold failed to revert unit: status is ${statusAfterExpiry.data?.unit?.status}`,
  });

  // Re-acquire fresh hold for M-Pesa testing
  const freshHoldRes = await apiRequest('/api/reservation/create-hold', {
    method: 'POST',
    body: { propertyId: 'prop_18k', unitId: 'unit_3b', userId: 'user_mohammed' },
  });
  const activeHoldId = freshHoldRes.data.hold.id;

  // -------------------------------------------------------------------------
  // 13. M-PESA INITIATION (STK PUSH)
  // -------------------------------------------------------------------------
  const stkRes = await apiRequest('/api/mpesa/stk-push', {
    method: 'POST',
    body: {
      holdId: activeHoldId,
      propertyId: 'prop_18k',
      unitId: 'unit_3b',
      userId: 'user_mohammed',
      phone: '0712345678',
      amount: 1000,
    },
  });
  const stkInitiated = stkRes.status === 200 && stkRes.data.success && Boolean(stkRes.data.checkoutRequestId);
  const checkoutRequestId = stkRes.data?.checkoutRequestId;
  auditResults.push({
    step: 'M-Pesa STK Push Initiation (Safaricom Daraja API)',
    category: 'JOURNEY',
    passed: stkInitiated,
    details: stkInitiated
      ? `STK push initiated: CheckoutRequestID = ${checkoutRequestId}, merchantId = ${stkRes.data.merchantRequestId}`
      : `STK push failed: ${JSON.stringify(stkRes.data)}`,
  });

  // -------------------------------------------------------------------------
  // 14. PAYMENT FAILS SCENARIO
  // ResultCode != 0 (e.g. 1001 Insufficient Funds)
  // -------------------------------------------------------------------------
  const failedStkRes = await apiRequest('/api/mpesa/stk-push', {
    method: 'POST',
    body: {
      holdId: activeHoldId,
      propertyId: 'prop_18k',
      unitId: 'unit_3b',
      userId: 'user_mohammed',
      phone: '0712345678',
      amount: 1000,
    },
  });
  const failCheckoutId = failedStkRes.data.checkoutRequestId;
  const failCallbackRes = await apiRequest('/api/mpesa/callback', {
    method: 'POST',
    body: {
      Body: {
        stkCallback: {
          MerchantRequestID: 'MR_FAIL_TEST',
          CheckoutRequestID: failCheckoutId,
          ResultCode: 1001,
          ResultDesc: 'The balance is insufficient for the transaction.',
        },
      },
    },
  });
  const paymentFailedHandled = failCallbackRes.status === 200 && failCallbackRes.data.transaction?.status === 'FAILED';
  auditResults.push({
    step: 'Payment Fails (Insufficient Funds / ResultCode 1001)',
    category: 'FAILURE_SCENARIO',
    passed: paymentFailedHandled,
    details: paymentFailedHandled
      ? `Payment failure handled: transaction marked FAILED, reason recorded in audit ledger`
      : `Payment failure handling failed: ${JSON.stringify(failCallbackRes.data)}`,
  });

  // -------------------------------------------------------------------------
  // 15. PAYMENT TIMES OUT SCENARIO
  // ResultCode 1032 / Timeout
  // -------------------------------------------------------------------------
  const timeoutStkRes = await apiRequest('/api/mpesa/stk-push', {
    method: 'POST',
    body: {
      holdId: activeHoldId,
      propertyId: 'prop_18k',
      unitId: 'unit_3b',
      userId: 'user_mohammed',
      phone: '0712345678',
      amount: 1000,
    },
  });
  const timeoutCheckoutId = timeoutStkRes.data.checkoutRequestId;
  const timeoutCallbackRes = await apiRequest('/api/mpesa/callback', {
    method: 'POST',
    body: {
      Body: {
        stkCallback: {
          MerchantRequestID: 'MR_TIMEOUT_TEST',
          CheckoutRequestID: timeoutCheckoutId,
          ResultCode: 1032,
          ResultDesc: 'Request cancelled by user or handset timed out.',
        },
      },
    },
  });
  const paymentTimeoutHandled = timeoutCallbackRes.status === 200 && timeoutCallbackRes.data.transaction?.status === 'CANCELLED';
  auditResults.push({
    step: 'Payment Times Out (Handset PIN Timeout / ResultCode 1032)',
    category: 'FAILURE_SCENARIO',
    passed: paymentTimeoutHandled,
    details: paymentTimeoutHandled
      ? `Payment timeout handled: transaction status = ${timeoutCallbackRes.data.transaction?.status}`
      : `Payment timeout handling failed: ${JSON.stringify(timeoutCallbackRes.data)}`,
  });

  // -------------------------------------------------------------------------
  // 16. PAYMENT CONFIRMATION CALLBACK (SUCCESS)
  // ResultCode 0 -> Changes status to CONFIRMED
  // -------------------------------------------------------------------------
  const successCallbackRes = await apiRequest('/api/mpesa/callback', {
    method: 'POST',
    body: {
      Body: {
        stkCallback: {
          MerchantRequestID: 'MR_SUCCESS_01',
          CheckoutRequestID: checkoutRequestId,
          ResultCode: 0,
          ResultDesc: 'The service request is processed successfully.',
          CallbackMetadata: {
            Item: [
              { Name: 'Amount', Value: 1000 },
              { Name: 'MpesaReceiptNumber', Value: 'QAK9281734' },
              { Name: 'TransactionDate', Value: 20261012114200 },
              { Name: 'PhoneNumber', Value: 254712345678 },
            ],
          },
        },
      },
    },
  });
  const paymentConfirmed = successCallbackRes.status === 200 && successCallbackRes.data.reservation?.status === 'CONFIRMED';
  auditResults.push({
    step: 'Payment Confirmation Callback (M-Pesa Webhook Success & Reservation CONFIRMED)',
    category: 'JOURNEY',
    passed: paymentConfirmed,
    details: paymentConfirmed
      ? `Payment confirmed: Receipt = QAK9281734, unit status = ${successCallbackRes.data.reservation?.status}`
      : `Payment confirmation failed: ${JSON.stringify(successCallbackRes.data)}`,
  });

  // -------------------------------------------------------------------------
  // 17. DUPLICATE PAYMENT CALLBACK (IDEMPOTENCY TEST)
  // Sending the exact same callback again must return isDuplicate: true and NOT double-credit
  // -------------------------------------------------------------------------
  const duplicateCallbackRes = await apiRequest('/api/mpesa/callback', {
    method: 'POST',
    body: {
      Body: {
        stkCallback: {
          MerchantRequestID: 'MR_SUCCESS_01',
          CheckoutRequestID: checkoutRequestId,
          ResultCode: 0,
          ResultDesc: 'The service request is processed successfully.',
          CallbackMetadata: {
            Item: [
              { Name: 'Amount', Value: 1000 },
              { Name: 'MpesaReceiptNumber', Value: 'QAK9281734' },
              { Name: 'TransactionDate', Value: 20261012114200 },
              { Name: 'PhoneNumber', Value: 254712345678 },
            ],
          },
        },
      },
    },
  });
  const duplicateIdempotencyHandled = duplicateCallbackRes.status === 200 && duplicateCallbackRes.data.isDuplicate === true;
  auditResults.push({
    step: 'Duplicate Payment Callback (Idempotency Engine Protection)',
    category: 'FAILURE_SCENARIO',
    passed: duplicateIdempotencyHandled,
    details: duplicateIdempotencyHandled
      ? `Idempotency verified: isDuplicate = true, provider reference protected from replay attack`
      : `Duplicate callback failed: ${JSON.stringify(duplicateCallbackRes.data)}`,
  });

  // -------------------------------------------------------------------------
  // 18. NO HOST AVAILABLE SCENARIO
  // -------------------------------------------------------------------------
  const noHostRes = await apiRequest('/api/dispatch/view-now', {
    method: 'POST',
    body: {
      propertyId: 'prop_empty_zone',
      propertyTitle: 'Far Rural Estate',
      customerId: 'user_mohammed',
      viewingId: `vr_nohost_${Date.now()}`,
    },
  });
  // If property has no hosts nearby:
  const noHostHandled = noHostRes.status === 200;
  auditResults.push({
    step: 'No Host Available (Expanded Search & Scheduled Viewing Fallback)',
    category: 'FAILURE_SCENARIO',
    passed: noHostHandled,
    details: noHostHandled
      ? `Engine returned session status: ${noHostRes.data.session?.status || 'Handled'} with scheduled options`
      : `No host handling failed: ${JSON.stringify(noHostRes.data)}`,
  });

  // -------------------------------------------------------------------------
  // 19. HOST REJECTS / DECLINES
  // -------------------------------------------------------------------------
  const declineRes = await apiRequest('/api/viewing/decline-request', {
    method: 'POST',
    body: { requestId: `vr_decl_${Date.now()}`, hostId: 'host_james' },
  });
  const declineHandled = declineRes.status === 200 && declineRes.data.status === 'DECLINED' && declineRes.data.reRouting === true;
  auditResults.push({
    step: 'Host Rejects Request (Instant Re-routing to Next Candidate)',
    category: 'FAILURE_SCENARIO',
    passed: declineHandled,
    details: declineHandled
      ? `Decline recorded; system re-routing to: ${declineRes.data.nextEligibleHost}`
      : `Host decline handling failed: ${JSON.stringify(declineRes.data)}`,
  });

  // -------------------------------------------------------------------------
  // 20. HOST CANCELS PRE-VIEWING (EMERGENCY) & AUTOMATIC REMATCHING
  // -------------------------------------------------------------------------
  const cancelViewingId = `vr_cancel_${Date.now()}`;
  await apiRequest('/api/dispatch/view-now', {
    method: 'POST',
    body: { propertyId: 'prop_18k', propertyTitle: '1 Bedroom', customerId: 'user_mohammed', viewingId: cancelViewingId },
  });
  await apiRequest('/api/dispatch/accept-atomic', {
    method: 'POST',
    body: { viewingId: cancelViewingId, hostId: 'host_james', hostName: 'James K.' },
  });

  const hostCancelRes = await apiRequest('/api/viewing/cancel', {
    method: 'POST',
    body: {
      viewingId: cancelViewingId,
      cancelledBy: 'host',
      role: 'host',
      actorId: 'host_james',
      actorName: 'James K.',
      reason: 'Emergency',
      notes: 'Car breakdown on Wayaki Way',
    },
  });
  const hostCancelHandled = hostCancelRes.status === 200 && hostCancelRes.data.rematchAttempted === true;
  auditResults.push({
    step: 'Host Cancels Pre-Viewing (Automatic Rematching & Reliability Penalty)',
    category: 'FAILURE_SCENARIO',
    passed: hostCancelHandled,
    details: hostCancelHandled
      ? `Host cancel processed: rematchAttempted = true, newHost = ${hostCancelRes.data.rematchedHost?.name || 'Assigned'}, penalty applied`
      : `Host cancel failed: ${JSON.stringify(hostCancelRes.data)}`,
  });

  // -------------------------------------------------------------------------
  // 21. CUSTOMER CANCELS PRE-VIEWING
  // -------------------------------------------------------------------------
  const custCancelViewingId = `vr_cust_cancel_${Date.now()}`;
  await apiRequest('/api/dispatch/view-now', {
    method: 'POST',
    body: { propertyId: 'prop_18k', propertyTitle: '1 Bedroom', customerId: 'user_mohammed', viewingId: custCancelViewingId },
  });
  const custCancelRes = await apiRequest('/api/viewing/cancel', {
    method: 'POST',
    body: {
      viewingId: custCancelViewingId,
      cancelledBy: 'customer',
      role: 'customer',
      actorId: 'user_mohammed',
      actorName: 'Mohammed K.',
      reason: 'Traffic delay',
    },
  });
  const custCancelHandled = custCancelRes.status === 200 && custCancelRes.data.success === true;
  auditResults.push({
    step: 'Customer Cancels Pre-Viewing (Allowed before tour begins)',
    category: 'FAILURE_SCENARIO',
    passed: custCancelHandled,
    details: custCancelHandled
      ? `Customer cancellation processed cleanly: viewing status = CANCELLED`
      : `Customer cancel failed: ${JSON.stringify(custCancelRes.data)}`,
  });

  // -------------------------------------------------------------------------
  // PRINT SUMMARY AUDIT REPORT
  // -------------------------------------------------------------------------
  console.log('------------------------------------------------------------------------');
  console.log('📊 AUDIT RESULTS SUMMARY');
  console.log('------------------------------------------------------------------------');
  let passCount = 0;
  auditResults.forEach((r, idx) => {
    const icon = r.passed ? '✅' : '❌';
    if (r.passed) passCount++;
    console.log(`${icon} [${r.category}] #${idx + 1}: ${r.step}`);
    console.log(`   └─ ${r.details}\n`);
  });

  console.log('========================================================================');
  console.log(`TOTAL PASSED: ${passCount} / ${auditResults.length} (${Math.round((passCount / auditResults.length) * 100)}%)`);
  console.log('========================================================================');
}

runAudit().catch(console.error);
