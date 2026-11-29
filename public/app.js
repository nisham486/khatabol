(() => {
  // -------------------------------------------------------------------------
  // Application State
  // -------------------------------------------------------------------------
  const state = {
    ledger: null,
    parsedCommand: null,
    ttsEnabled: true,
    isListening: false,
    customerFilter: 'all',
    customerSearch: '',
    highlightedCustomerId: null,
    recognition: null,
    voices: []
  };

  // -------------------------------------------------------------------------
  // DOM References
  // -------------------------------------------------------------------------
  const el = {
    shopNameLabel: document.getElementById('shopNameLabel'),
    syncStatusPill: document.getElementById('syncStatusPill'),
    syncStatusText: document.getElementById('syncStatusText'),
    manualEntryBtn: document.getElementById('manualEntryBtn'),
    resetDemoBtn: document.getElementById('resetDemoBtn'),
    tabBtns: document.querySelectorAll('.tab-btn'),
    tabViews: document.querySelectorAll('.tab-view'),
    languageSelect: document.getElementById('languageSelect'),
    ttsToggleBtn: document.getElementById('ttsToggleBtn'),
    activeLangBadge: document.getElementById('activeLangBadge'),
    sttSupportBadge: document.getElementById('sttSupportBadge'),
    ttsSupportBadge: document.getElementById('ttsSupportBadge'),
    micBtn: document.getElementById('micBtn'),
    micLabel: document.getElementById('micLabel'),
    micHint: document.getElementById('micHint'),
    interimBox: document.getElementById('interimBox'),
    interimText: document.getElementById('interimText'),
    voiceErrorBanner: document.getElementById('voiceErrorBanner'),
    voiceErrorText: document.getElementById('voiceErrorText'),
    retryMicBtn: document.getElementById('retryMicBtn'),
    textFallbackForm: document.getElementById('textFallbackForm'),
    transcriptInput: document.getElementById('transcriptInput'),
    sampleBtns: document.querySelectorAll('.chip-btn'),
    // Confirmation Card
    confirmCard: document.getElementById('confirmCard'),
    intentBadge: document.getElementById('intentBadge'),
    confidenceBadge: document.getElementById('confidenceBadge'),
    replaySpeechBtn: document.getElementById('replaySpeechBtn'),
    spokenBanner: document.getElementById('spokenBanner'),
    warningBanner: document.getElementById('warningBanner'),
    confirmFormFields: document.getElementById('confirmFormFields'),
    fieldCustomerBox: document.getElementById('fieldCustomerBox'),
    fieldItemsBox: document.getElementById('fieldItemsBox'),
    fieldTotalBox: document.getElementById('fieldTotalBox'),
    fieldPaidBox: document.getElementById('fieldPaidBox'),
    fieldModeBox: document.getElementById('fieldModeBox'),
    confirmCustomer: document.getElementById('confirmCustomer'),
    confirmMode: document.getElementById('confirmMode'),
    confirmItems: document.getElementById('confirmItems'),
    confirmTotal: document.getElementById('confirmTotal'),
    confirmPaid: document.getElementById('confirmPaid'),
    confirmUdhaar: document.getElementById('confirmUdhaar'),
    confirmSaveBtn: document.getElementById('confirmSaveBtn'),
    editFocusBtn: document.getElementById('editFocusBtn'),
    speakAgainBtn: document.getElementById('speakAgainBtn'),
    dismissConfirmBtn: document.getElementById('dismissConfirmBtn'),
    // Ledger
    customerCountSubtitle: document.getElementById('customerCountSubtitle'),
    totalPendingHeader: document.getElementById('totalPendingHeader'),
    customerSearch: document.getElementById('customerSearch'),
    filterPills: document.querySelectorAll('.pill-btn'),
    customerList: document.getElementById('customerList'),
    transactionList: document.getElementById('transactionList'),
    // Summary & Reminder
    summaryDateLabel: document.getElementById('summaryDateLabel'),
    speakSummaryBtn: document.getElementById('speakSummaryBtn'),
    kpiTotalSales: document.getElementById('kpiTotalSales'),
    kpiCash: document.getElementById('kpiCash'),
    kpiUpi: document.getElementById('kpiUpi'),
    kpiUdhaar: document.getElementById('kpiUdhaar'),
    topPendingList: document.getElementById('topPendingList'),
    reminderPreviewCard: document.getElementById('reminderPreviewCard'),
    reminderTargetTitle: document.getElementById('reminderTargetTitle'),
    reminderDraftText: document.getElementById('reminderDraftText'),
    copyReminderBtn: document.getElementById('copyReminderBtn'),
    shareReminderBtn: document.getElementById('shareReminderBtn'),
    closeReminderBtn: document.getElementById('closeReminderBtn'),
    reminderCopyStatus: document.getElementById('reminderCopyStatus'),
    toast: document.getElementById('toast')
  };

  // -------------------------------------------------------------------------
  // Utilities
  // -------------------------------------------------------------------------
  function formatINR(amount) {
    const num = Number(amount) || 0;
    return `₹${num.toLocaleString('en-IN')}`;
  }

  function formatTime(isoStr) {
    if (!isoStr) return '';
    try {
      const d = new Date(isoStr);
      return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  }

  function showToast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.remove('hidden');
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => {
      el.toast.classList.add('hidden');
    }, 3200);
  }

  function updateSyncStatus(online) {
    if (online) {
      el.syncStatusPill.classList.remove('offline');
      el.syncStatusText.textContent = 'Local Mode • Saved';
    } else {
      el.syncStatusPill.classList.add('offline');
      el.syncStatusText.textContent = 'Offline • Local Cache';
    }
  }

  // -------------------------------------------------------------------------
  // True Multi-Language SpeechRecognition & speechSynthesis
  // -------------------------------------------------------------------------
  function getMatchingVoice(lang) {
    if (!('speechSynthesis' in window)) return null;
    const voices = state.voices.length ? state.voices : window.speechSynthesis.getVoices();
    const lowerLang = lang.toLowerCase();
    const prefix = lowerLang.split('-')[0];

    // 1. Exact BCP-47 match (e.g. kn-IN, ta-IN, te-IN, hi-IN, en-IN)
    const exact = voices.find((v) => v.lang && v.lang.toLowerCase() === lowerLang);
    if (exact) return exact;

    // 2. Same language prefix match (e.g. kn, ta, te, hi, en)
    const prefixMatch = voices.find((v) => v.lang && v.lang.toLowerCase().startsWith(prefix));
    return prefixMatch || null;
  }

  function updateSpeechStatusBadges() {
    const lang = el.languageSelect.value;
    el.activeLangBadge.textContent = `Active: ${lang}`;

    const hasSTT = Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
    el.sttSupportBadge.textContent = hasSTT ? `Mic: Ready (${lang})` : 'Mic: Unavailable (use Text/Samples)';
    el.sttSupportBadge.classList.toggle('status-ok', hasSTT);
    el.sttSupportBadge.classList.toggle('status-warn', !hasSTT);

    if (!('speechSynthesis' in window)) {
      el.ttsSupportBadge.textContent = 'TTS: Browser unsupported (text only)';
      el.ttsSupportBadge.classList.add('status-warn');
      return;
    }

    const matchedVoice = getMatchingVoice(lang);
    if (matchedVoice) {
      el.ttsSupportBadge.textContent = `TTS: ${matchedVoice.name} (${matchedVoice.lang})`;
      el.ttsSupportBadge.classList.add('status-ok');
      el.ttsSupportBadge.classList.remove('status-warn');
    } else {
      el.ttsSupportBadge.textContent = `TTS: No OS voice for ${lang} (text + lang fallback)`;
      el.ttsSupportBadge.classList.remove('status-ok');
      el.ttsSupportBadge.classList.add('status-warn');
    }
  }

  function speakText(text, lang) {
    if (!state.ttsEnabled || !text || !('speechSynthesis' in window)) return;
    const targetLang = lang || el.languageSelect.value;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = targetLang;
      utterance.rate = 0.98;

      const matchedVoice = getMatchingVoice(targetLang);
      if (matchedVoice) {
        utterance.voice = matchedVoice;
      }
      utterance.onerror = () => {
        // Gracefully ignore missing regional OS voice pack errors
      };
      window.speechSynthesis.speak(utterance);
    } catch {
      // Text response is always visible on screen
    }
  }

  function showVoiceError(msg) {
    el.voiceErrorText.textContent = msg;
    el.voiceErrorBanner.classList.remove('hidden');
  }

  function hideVoiceError() {
    el.voiceErrorBanner.classList.add('hidden');
  }

  function initSpeechRecognition() {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      el.micHint.textContent =
        'Live mic not supported in this browser — use One-Tap Sample Phrases or type below.';
      return null;
    }

    const recognition = new SpeechRec();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    recognition.lang = el.languageSelect.value;

    recognition.onstart = () => {
      state.isListening = true;
      hideVoiceError();
      el.interimBox.classList.remove('hidden');
      el.interimText.textContent = `Listening in ${el.languageSelect.value}...`;
      el.micBtn.classList.add('listening');
      el.micLabel.textContent = `Listening (${el.languageSelect.value})...`;
    };

    recognition.onend = () => {
      state.isListening = false;
      el.micBtn.classList.remove('listening');
      el.micLabel.textContent = 'Tap to Speak';
      el.interimBox.classList.add('hidden');
    };

    recognition.onerror = (event) => {
      state.isListening = false;
      el.micBtn.classList.remove('listening');
      el.micLabel.textContent = 'Tap to Speak';
      el.interimBox.classList.add('hidden');

      const errMap = {
        'not-allowed': 'Microphone permission denied. Allow mic access in browser settings and tap Retry.',
        'service-not-allowed': 'Microphone access blocked by browser. Use HTTPS/localhost or type below.',
        'no-speech': 'No speech heard. Tap Retry Mic and speak clearly after the red ring appears.',
        'audio-capture': 'No microphone found on this device. Use Text Input or Sample Phrases.',
        network: 'Speech recognition network error. You can still type or tap Sample Phrases offline.'
      };
      showVoiceError(errMap[event.error] || `Mic error (${event.error}). Tap Retry or type below.`);
    };

    recognition.onresult = (event) => {
      let interimTranscript = '';
      let finalTranscript = '';
      let finalConfidence = 0.88;

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        if (res.isFinal) {
          finalTranscript += res[0].transcript;
          if (typeof res[0].confidence === 'number' && res[0].confidence > 0) {
            finalConfidence = res[0].confidence;
          }
        } else {
          interimTranscript += res[0].transcript;
        }
      }

      if (interimTranscript) {
        el.interimBox.classList.remove('hidden');
        el.interimText.textContent = interimTranscript;
      }

      if (finalTranscript.trim()) {
        el.interimBox.classList.add('hidden');
        el.transcriptInput.value = finalTranscript.trim();
        parseTranscript(finalTranscript.trim(), finalConfidence);
      }
    };

    return recognition;
  }

  function toggleListening() {
    hideVoiceError();
    if (!state.recognition) {
      state.recognition = initSpeechRecognition();
    }
    if (!state.recognition) {
      el.transcriptInput.focus();
      showVoiceError('Browser SpeechRecognition is unavailable here. Please type or tap a sample phrase.');
      return;
    }

    if (state.isListening) {
      state.recognition.stop();
    } else {
      state.recognition.lang = el.languageSelect.value;
      try {
        state.recognition.start();
      } catch (err) {
        showVoiceError('Could not start microphone. Tap Retry Mic.');
      }
    }
  }

  // -------------------------------------------------------------------------
  // Local Deterministic Draft Reminder Fallback (Never Fails)
  // -------------------------------------------------------------------------
  function buildLocalDraftReminder(customerName, shopName, balance, lang) {
    const bal = Number(balance) || 0;
    const drafts = {
      'hi-IN': `Namaste ${customerName} ji, ${shopName} se yaad dilana tha ki aapka ₹${bal} udhaar baaki hai. Suvidha anusar UPI ya Cash se jama kar dein. Dhanyavaad!`,
      'kn-IN': `Namaskara ${customerName} avare, ${shopName} inda nimma ₹${bal} baaki ide. Dayavittu UPI athava Cash mulaka jama maadi. Dhanyavadagalu!`,
      'ta-IN': `Vanakkam ${customerName}, ${shopName}-il ungal ₹${bal} baaki ulladhu. Thayavu seidhu UPI alladhu Cash moolam seluthavum. Nandri!`,
      'te-IN': `Namaskaram ${customerName} gaaru, ${shopName} lo mee ₹${bal} baaki undi. Dayachesi UPI leda Cash dwaara chellinchandi. Dhanyavaadalu!`,
      'en-IN': `Hello ${customerName}, gentle reminder from ${shopName}: your pending khata balance is ₹${bal}. You may pay via UPI or Cash at your convenience. Thank you!`
    };
    return drafts[lang] || drafts['en-IN'];
  }

  // -------------------------------------------------------------------------
  // API Calls with Resilient Local Fallbacks
  // -------------------------------------------------------------------------
  async function loadLedger() {
    try {
      const res = await fetch('/api/ledger');
      if (!res.ok) throw new Error('Failed to load ledger');
      const data = await res.json();
      state.ledger = data;
      localStorage.setItem('khatabol_cache', JSON.stringify(data));
      updateSyncStatus(true);
      renderAll();
    } catch {
      updateSyncStatus(false);
      const cached = localStorage.getItem('khatabol_cache');
      if (cached) {
        state.ledger = JSON.parse(cached);
        renderAll();
      }
    }
  }

  async function parseTranscript(transcript, confidence = 0.95) {
    const language = el.languageSelect.value;
    try {
      const res = await fetch('/api/parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transcript, language, confidence })
      });
      if (!res.ok) throw new Error('Parse failed');
      const parsed = await res.json();
      state.parsedCommand = parsed;
      renderConfirmCard(parsed);
      speakText(parsed.spokenReply, language);

      if (parsed.intent === 'CHECK_BALANCE' && parsed.customerId) {
        state.highlightedCustomerId = parsed.customerId;
        renderCustomers();
      }
    } catch {
      // Offline/local fallback so user is never blocked
      const fallbackParsed = {
        intent: 'ADD_TRANSACTION',
        confidence: 0.5,
        rawTranscript: transcript,
        language,
        customerName: '',
        items: [{ name: transcript || 'Manual Item', qty: 1, unit: 'lot', rate: 0, amount: 0 }],
        total: 0,
        paid: 0,
        udhaar: 0,
        paymentMode: 'CASH',
        uncertainFields: ['customerName', 'total'],
        warnings: ['Offline fallback mode: please verify customer name and amount below.'],
        spokenReply: `Please verify details for "${transcript}".`
      };
      state.parsedCommand = fallbackParsed;
      renderConfirmCard(fallbackParsed);
    }
  }

  async function saveConfirmedTransaction() {
    const parsed = state.parsedCommand || { intent: 'ADD_TRANSACTION', items: [] };
    const isPayment = parsed.intent === 'RECORD_PAYMENT';
    const customerName = el.confirmCustomer.value.trim();
    const total = Number(el.confirmTotal.value) || 0;
    const paid = Number(el.confirmPaid.value) || 0;
    const paymentMode = el.confirmMode.value;

    if (!customerName) {
      el.fieldCustomerBox.classList.add('uncertain');
      el.confirmCustomer.focus();
      showToast('Please enter the customer name.');
      return;
    }

    if (!isPayment && total <= 0) {
      el.fieldTotalBox.classList.add('uncertain');
      el.confirmTotal.focus();
      showToast('Please enter a total bill greater than ₹0.');
      return;
    }

    const payload = {
      type: isPayment ? 'PAYMENT' : 'SALE',
      customerName,
      items: isPayment
        ? []
        : parsed.items && parsed.items.length > 0 && parsed.total === total
        ? parsed.items
        : [{ name: el.confirmItems.value || 'Items', qty: 1, unit: 'lot', rate: total, amount: total }],
      total: isPayment ? paid : total,
      paid,
      paymentMode,
      rawTranscript: parsed.rawTranscript || el.transcriptInput.value,
      language: el.languageSelect.value
    };

    try {
      const res = await fetch('/api/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const errData = await res.json();
        showToast(errData.error || 'Could not save entry.');
        return;
      }

      const data = await res.json();
      state.ledger = data.ledger;
      state.highlightedCustomerId = data.customer.id;
      localStorage.setItem('khatabol_cache', JSON.stringify(data.ledger));
      el.confirmCard.classList.add('hidden');
      el.transcriptInput.value = '';
      renderAll();

      const savedMsg = isPayment
        ? `Saved ₹${paid} ${paymentMode} payment from ${customerName}.`
        : `Saved ₹${total} entry for ${customerName}.`;
      showToast(savedMsg);
      speakText(savedMsg, el.languageSelect.value);
    } catch {
      // Offline / server-unreachable fallback: save into localStorage cache so counter never blocks
      updateSyncStatus(false);
      if (!state.ledger) {
        state.ledger = {
          shopName: 'Laxmi Kirana & General Store',
          customers: [],
          transactions: [],
          summary: { date: new Date().toISOString().slice(0, 10), totalSales: 0, cashCollected: 0, upiCollected: 0, newUdhaar: 0, totalPendingUdhaar: 0, topPending: [] }
        };
      }
      const now = new Date().toISOString();
      let cust = state.ledger.customers.find((c) => c.name.toLowerCase() === customerName.toLowerCase());
      if (!cust) {
        cust = { id: `cust_${Date.now()}`, name: customerName, phone: '', balance: 0, lastActivity: now };
        state.ledger.customers.push(cust);
      }
      const udhaarDelta = isPayment ? 0 : Math.max(0, payload.total - payload.paid);
      cust.balance = isPayment
        ? Math.max(0, (Number(cust.balance) || 0) - payload.paid)
        : (Number(cust.balance) || 0) + udhaarDelta;
      cust.lastActivity = now;

      const localTx = {
        id: `tx_local_${Date.now()}`,
        ...payload,
        customerId: cust.id,
        udhaar: udhaarDelta,
        timestamp: now
      };
      state.ledger.transactions.unshift(localTx);

      // Recompute summary locally
      const s = state.ledger.summary || {};
      if (isPayment) {
        if (paymentMode === 'CASH') s.cashCollected = (s.cashCollected || 0) + payload.paid;
        if (paymentMode === 'UPI') s.upiCollected = (s.upiCollected || 0) + payload.paid;
      } else {
        s.totalSales = (s.totalSales || 0) + payload.total;
        s.newUdhaar = (s.newUdhaar || 0) + udhaarDelta;
        if (paymentMode === 'CASH') s.cashCollected = (s.cashCollected || 0) + payload.paid;
        if (paymentMode === 'UPI') s.upiCollected = (s.upiCollected || 0) + payload.paid;
      }
      s.totalPendingUdhaar = state.ledger.customers.reduce((sum, c) => sum + Math.max(0, Number(c.balance) || 0), 0);
      s.topPending = [...state.ledger.customers].filter((c) => c.balance > 0).sort((a, b) => b.balance - a.balance).slice(0, 5);
      state.ledger.summary = s;

      state.highlightedCustomerId = cust.id;
      localStorage.setItem('khatabol_cache', JSON.stringify(state.ledger));
      el.confirmCard.classList.add('hidden');
      el.transcriptInput.value = '';
      renderAll();

      const offlineMsg = `Saved ₹${isPayment ? paid : total} for ${customerName} (Offline Cache).`;
      showToast(offlineMsg);
      speakText(offlineMsg, el.languageSelect.value);
    }
  }

  async function openReminderDraft(customerId, customerName = 'Customer', balance = 0) {
    const lang = el.languageSelect.value;
    const shopName = (state.ledger && state.ledger.shopName) || 'Laxmi Kirana & General Store';

    let targetName = customerName;
    let targetBal = balance;
    let draftMessage = buildLocalDraftReminder(targetName, shopName, targetBal, lang);
    let note = 'Preview only — never sent externally without your explicit confirmation.';

    try {
      const res = await fetch(`/api/customers/${encodeURIComponent(customerId)}/remind`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ language: lang, customerName, balance })
      });
      if (res.ok) {
        const data = await res.json();
        targetName = data.customerName || targetName;
        targetBal = data.balance ?? targetBal;
        draftMessage = data.draftMessage || draftMessage;
        note = data.note || note;
      }
    } catch {
      // Seamless local fallback — never show a "failed to generate draft" error!
    }

    switchTab('summary');
    el.reminderTargetTitle.textContent = `Draft Reminder for ${targetName} (${formatINR(targetBal)} due)`;
    el.reminderDraftText.value = draftMessage;
    el.reminderCopyStatus.textContent = note;
    el.reminderPreviewCard.classList.remove('hidden');
    el.reminderPreviewCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  async function resetDemoData() {
    if (!window.confirm('Reset ledger to clean sample data for demo/testing?')) return;
    try {
      const res = await fetch('/api/reset-demo', { method: 'POST' });
      if (res.ok) {
        const data = await res.json();
        state.ledger = data.ledger;
        state.highlightedCustomerId = null;
        localStorage.setItem('khatabol_cache', JSON.stringify(data.ledger));
        el.confirmCard.classList.add('hidden');
        el.reminderPreviewCard.classList.add('hidden');
        renderAll();
        showToast('Demo ledger reset cleanly!');
      }
    } catch {
      showToast('Could not reset demo data.');
    }
  }

  // -------------------------------------------------------------------------
  // Rendering Functions
  // -------------------------------------------------------------------------
  function renderConfirmCard(parsed) {
    el.confirmCard.classList.remove('hidden');
    el.intentBadge.textContent = parsed.intent;

    const confPct = Math.round((parsed.confidence || 0) * 100);
    el.confidenceBadge.textContent = `${confPct}% confident`;
    el.confidenceBadge.classList.toggle('low', confPct < 70);

    el.spokenBanner.textContent = parsed.spokenReply || 'Ready to review.';

    if (parsed.warnings && parsed.warnings.length > 0) {
      el.warningBanner.textContent = `⚠️ ${parsed.warnings.join(' ')}`;
      el.warningBanner.classList.remove('hidden');
    } else {
      el.warningBanner.classList.add('hidden');
    }

    [el.fieldCustomerBox, el.fieldItemsBox, el.fieldTotalBox, el.fieldPaidBox, el.fieldModeBox].forEach(
      (box) => box.classList.remove('uncertain')
    );

    const uncertain = new Set(parsed.uncertainFields || []);
    if (uncertain.has('customerName')) el.fieldCustomerBox.classList.add('uncertain');
    if (uncertain.has('items')) el.fieldItemsBox.classList.add('uncertain');
    if (uncertain.has('total')) el.fieldTotalBox.classList.add('uncertain');
    if (uncertain.has('paid')) el.fieldPaidBox.classList.add('uncertain');

    const isReadOnlyIntent = parsed.intent === 'CHECK_BALANCE' || parsed.intent === 'DAY_SUMMARY';
    el.confirmFormFields.classList.toggle('hidden', isReadOnlyIntent);
    el.confirmSaveBtn.classList.toggle('hidden', isReadOnlyIntent || parsed.intent === 'UNCLEAR');
    el.editFocusBtn.classList.toggle('hidden', isReadOnlyIntent);

    if (!isReadOnlyIntent) {
      el.confirmCustomer.value = parsed.customerName || '';
      el.confirmMode.value = parsed.paymentMode || 'CASH';

      if (parsed.intent === 'RECORD_PAYMENT') {
        el.confirmItems.value = 'Udhaar Repayment';
        el.confirmTotal.value = parsed.previousBalance || parsed.paid || 0;
        el.confirmPaid.value = parsed.paid || 0;
        el.confirmUdhaar.value = parsed.newBalance || 0;
      } else {
        const itemsSummary = (parsed.items || [])
          .map((it) => `${it.name} (${it.qty} ${it.unit} @ ₹${it.rate})`)
          .join(', ');
        el.confirmItems.value = itemsSummary;
        el.confirmTotal.value = parsed.total || 0;
        el.confirmPaid.value = parsed.paid || 0;
        el.confirmUdhaar.value = parsed.udhaar || 0;
      }
    }
  }

  function recalculateUdhaarField() {
    const total = Number(el.confirmTotal.value) || 0;
    const paid = Number(el.confirmPaid.value) || 0;
    el.confirmUdhaar.value = Math.max(0, total - paid);
  }

  function renderCustomers() {
    if (!state.ledger) return;
    const { customers, summary } = state.ledger;
    el.totalPendingHeader.textContent = formatINR(summary.totalPendingUdhaar);

    const search = state.customerSearch.toLowerCase();
    const filtered = customers.filter((c) => {
      const matchesSearch = c.name.toLowerCase().includes(search);
      if (!matchesSearch) return false;
      if (state.customerFilter === 'pending') return c.balance > 0;
      if (state.customerFilter === 'settled') return c.balance <= 0;
      return true;
    });

    el.customerCountSubtitle.textContent = `${filtered.length} of ${customers.length} customers shown`;

    if (filtered.length === 0) {
      el.customerList.innerHTML = '<p class="panel-subtitle">No matching customers found.</p>';
      return;
    }

    el.customerList.innerHTML = filtered
      .map((c) => {
        const isPending = c.balance > 0;
        const isHighlighted = state.highlightedCustomerId === c.id;
        return `
          <div class="customer-card ${isHighlighted ? 'highlighted' : ''}" data-id="${c.id}">
            <div>
              <h3 class="customer-name">${c.name}</h3>
              <span class="customer-meta">Last activity: ${formatTime(c.lastActivity) || 'Today'}</span>
            </div>
            <div class="customer-right">
              <span class="balance-badge ${isPending ? 'pending' : 'settled'}">
                ${isPending ? `${formatINR(c.balance)} Udhaar` : 'Settled ₹0'}
              </span>
              ${
                isPending
                  ? `<button type="button" class="mini-btn js-settle" data-name="${c.name}" data-bal="${c.balance}">Pay</button>
                     <button type="button" class="mini-btn js-remind" data-id="${c.id}" data-name="${c.name}" data-bal="${c.balance}">Remind</button>`
                  : ''
              }
            </div>
          </div>
        `;
      })
      .join('');
  }

  function renderTransactions() {
    if (!state.ledger) return;
    const txs = state.ledger.transactions || [];
    if (txs.length === 0) {
      el.transactionList.innerHTML = '<p class="panel-subtitle">No transactions recorded yet.</p>';
      return;
    }

    el.transactionList.innerHTML = txs
      .slice(0, 20)
      .map((tx) => {
        const itemText =
          tx.type === 'PAYMENT'
            ? 'Udhaar Repayment received'
            : (tx.items || []).map((i) => `${i.qty} ${i.unit} ${i.name}`).join(', ') || 'Store items';
        const modeClass = `mode-${tx.paymentMode || 'CASH'}`;
        return `
          <div class="tx-row">
            <div class="tx-top">
              <span class="tx-customer">${tx.customerName}</span>
              <span class="tx-amount">${tx.type === 'PAYMENT' ? `+${formatINR(tx.paid)}` : formatINR(tx.total)}</span>
            </div>
            <div class="tx-details">${itemText}</div>
            <div class="tx-tags">
              <span class="mode-tag ${modeClass}">${tx.paymentMode}</span>
              ${tx.paid > 0 && tx.type === 'SALE' ? `<span>Paid ${formatINR(tx.paid)}</span>` : ''}
              ${tx.udhaar > 0 ? `<span style="color: var(--amber); font-weight:700;">Udhaar ${formatINR(tx.udhaar)}</span>` : ''}
              <span class="tx-time">${formatTime(tx.timestamp)}</span>
            </div>
          </div>
        `;
      })
      .join('');
  }

  function renderSummary() {
    if (!state.ledger) return;
    const s = state.ledger.summary;
    el.summaryDateLabel.textContent = s.date || 'Today';
    el.kpiTotalSales.textContent = formatINR(s.totalSales);
    el.kpiCash.textContent = formatINR(s.cashCollected);
    el.kpiUpi.textContent = formatINR(s.upiCollected);
    el.kpiUdhaar.textContent = formatINR(s.newUdhaar);

    if (!s.topPending || s.topPending.length === 0) {
      el.topPendingList.innerHTML = '<p class="panel-subtitle">All customers are settled! 🎉</p>';
      return;
    }

    el.topPendingList.innerHTML = s.topPending
      .map(
        (c) => `
        <div class="customer-card">
          <div>
            <h3 class="customer-name">${c.name}</h3>
            <span class="customer-meta">Pending Khata Balance</span>
          </div>
          <div class="customer-right">
            <span class="balance-badge pending">${formatINR(c.balance)}</span>
            <button type="button" class="btn btn-secondary js-remind" data-id="${c.id}" data-name="${c.name}" data-bal="${c.balance}">
              💬 Draft Reminder
            </button>
          </div>
        </div>
      `
      )
      .join('');
  }

  function renderAll() {
    if (state.ledger && state.ledger.shopName) {
      el.shopNameLabel.textContent = state.ledger.shopName;
    }
    renderCustomers();
    renderTransactions();
    renderSummary();
  }

  function switchTab(tabName) {
    el.tabBtns.forEach((b) => b.classList.toggle('active', b.dataset.tab === tabName));
    el.tabViews.forEach((v) => v.classList.toggle('active', v.id === `view-${tabName}`));
  }

  // -------------------------------------------------------------------------
  // Event Listeners
  // -------------------------------------------------------------------------
  el.tabBtns.forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  el.languageSelect.addEventListener('change', () => {
    const newLang = el.languageSelect.value;
    if (state.recognition) {
      state.recognition.lang = newLang;
    }
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    updateSpeechStatusBadges();
    showToast(`Language switched to ${newLang}`);
  });

  if ('speechSynthesis' in window) {
    state.voices = window.speechSynthesis.getVoices();
    window.speechSynthesis.onvoiceschanged = () => {
      state.voices = window.speechSynthesis.getVoices();
      updateSpeechStatusBadges();
    };
  }

  el.ttsToggleBtn.addEventListener('click', () => {
    state.ttsEnabled = !state.ttsEnabled;
    el.ttsToggleBtn.classList.toggle('active', state.ttsEnabled);
    el.ttsToggleBtn.setAttribute('aria-pressed', String(state.ttsEnabled));
    el.ttsToggleBtn.textContent = state.ttsEnabled ? '🔊 Read-Back: ON' : '🔇 Read-Back: OFF';
  });

  el.micBtn.addEventListener('click', toggleListening);
  el.retryMicBtn.addEventListener('click', toggleListening);

  el.manualEntryBtn.addEventListener('click', () => {
    switchTab('counter');
    state.parsedCommand = {
      intent: 'MANUAL_ENTRY',
      confidence: 1.0,
      rawTranscript: 'Manual Entry',
      language: el.languageSelect.value,
      customerName: '',
      items: [],
      total: 0,
      paid: 0,
      udhaar: 0,
      paymentMode: 'CASH',
      uncertainFields: [],
      warnings: [],
      spokenReply: 'Enter transaction details manually and click Confirm & Save.'
    };
    renderConfirmCard(state.parsedCommand);
    el.confirmCustomer.focus();
  });

  el.resetDemoBtn.addEventListener('click', resetDemoData);

  el.textFallbackForm.addEventListener('submit', (e) => {
    e.preventDefault();
    parseTranscript(el.transcriptInput.value, 0.95);
  });

  el.sampleBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const sample = btn.dataset.sample;
      el.transcriptInput.value = sample;
      const conf = sample.includes('uhh') ? 0.25 : 0.96;
      parseTranscript(sample, conf);
    });
  });

  el.confirmTotal.addEventListener('input', recalculateUdhaarField);
  el.confirmPaid.addEventListener('input', recalculateUdhaarField);
  el.confirmSaveBtn.addEventListener('click', saveConfirmedTransaction);
  el.editFocusBtn.addEventListener('click', () => el.confirmCustomer.focus());

  el.speakAgainBtn.addEventListener('click', () => {
    el.confirmCard.classList.add('hidden');
    toggleListening();
  });

  el.dismissConfirmBtn.addEventListener('click', () => {
    el.confirmCard.classList.add('hidden');
  });

  el.replaySpeechBtn.addEventListener('click', () => {
    if (state.parsedCommand && state.parsedCommand.spokenReply) {
      speakText(state.parsedCommand.spokenReply, el.languageSelect.value);
    }
  });

  el.customerSearch.addEventListener('input', (e) => {
    state.customerSearch = e.target.value;
    renderCustomers();
  });

  el.filterPills.forEach((pill) => {
    pill.addEventListener('click', () => {
      state.customerFilter = pill.dataset.filter;
      el.filterPills.forEach((p) => p.classList.toggle('active', p === pill));
      renderCustomers();
    });
  });

  document.addEventListener('click', (e) => {
    const settleBtn = e.target.closest('.js-settle');
    if (settleBtn) {
      const name = settleBtn.dataset.name;
      const bal = settleBtn.dataset.bal;
      const phrase = `${name} ${bal} rupees UPI diya`;
      el.transcriptInput.value = phrase;
      parseTranscript(phrase, 0.98);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const remindBtn = e.target.closest('.js-remind');
    if (remindBtn) {
      openReminderDraft(remindBtn.dataset.id, remindBtn.dataset.name, remindBtn.dataset.bal);
    }
  });

  el.speakSummaryBtn.addEventListener('click', () => {
    parseTranscript('Aaj ka hisaab', 0.99);
  });

  el.copyReminderBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(el.reminderDraftText.value);
      el.reminderCopyStatus.textContent = '✅ Copied to clipboard! Paste in WhatsApp/SMS when ready.';
    } catch {
      el.reminderDraftText.select();
      el.reminderCopyStatus.textContent = 'Select and copy the text above.';
    }
  });

  el.shareReminderBtn.addEventListener('click', async () => {
    const text = el.reminderDraftText.value;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'KhataBol Payment Reminder', text });
        return;
      } catch {
        // User cancelled or share unsupported, fall back to copy
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      el.reminderCopyStatus.textContent = '✅ Copied to clipboard for sharing!';
    } catch {
      el.reminderDraftText.select();
    }
  });

  el.closeReminderBtn.addEventListener('click', () => {
    el.reminderPreviewCard.classList.add('hidden');
  });

  window.addEventListener('online', () => updateSyncStatus(true));
  window.addEventListener('offline', () => updateSyncStatus(false));

  // Initial Boot
  updateSpeechStatusBadges();
  loadLedger();
})();
