// InfinityMail Application Logic

// API Configuration
const API_BASE_URL = 'https://www.1secmail.com/api/v1/';
const DEFAULT_DOMAINS = ['1secmail.com', '1secmail.org', '1secmail.net'];
const MAX_DOT_VARIATIONS = 2048; // Prevent browser freeze on long names

// Application State
let state = {
  activeTab: 'temp-mail', // 'temp-mail' | 'gmail-generator' | 'dev-api'
  tempEmails: [],        // Array of { address: string, login: string, domain: string, createdAt: timestamp }
  activeTempEmail: null,  // Currently selected temp email object
  messages: [],          // Current messages in active inbox
  activeMessage: null,   // Selected message details
  pollingIntervalId: null,
  domains: [],           // Available domains from API
  generatedAliases: [],  // Currently generated Gmail aliases
  apiLanguage: 'python'  // 'python' | 'nodejs' | 'curl'
};

// Initialisation
document.addEventListener('DOMContentLoaded', () => {
  loadStateFromStorage();
  initUI();
  fetchDomains();
  
  // Set up polling for active email if we have one
  if (state.activeTempEmail) {
    startInboxPolling();
  }
});

// Load and Save State via localStorage
function loadStateFromStorage() {
  const savedTempEmails = localStorage.getItem('infinitymail_temp_emails');
  const savedActiveEmail = localStorage.getItem('infinitymail_active_email');
  
  if (savedTempEmails) {
    try {
      state.tempEmails = JSON.parse(savedTempEmails);
    } catch (e) {
      state.tempEmails = [];
    }
  }
  
  if (savedActiveEmail) {
    try {
      state.activeTempEmail = JSON.parse(savedActiveEmail);
    } catch (e) {
      state.activeTempEmail = null;
    }
  }
}

function saveStateToStorage() {
  localStorage.setItem('infinitymail_temp_emails', JSON.stringify(state.tempEmails));
  localStorage.setItem('infinitymail_active_email', JSON.stringify(state.activeTempEmail));
}

// UI Setup and Event Handlers
function initUI() {
  // Tab Switching
  const tabButtons = document.querySelectorAll('.tab-btn');
  tabButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const tabName = btn.getAttribute('data-tab');
      switchTab(tabName);
    });
  });

  // Temp Mail Actions
  document.getElementById('btn-gen-random').addEventListener('click', () => generateTempEmail(true));
  document.getElementById('btn-gen-custom').addEventListener('click', () => generateTempEmail(false));
  document.getElementById('btn-refresh-inbox').addEventListener('click', refreshInbox);
  document.getElementById('btn-copy-active-email').addEventListener('click', () => {
    if (state.activeTempEmail) {
      copyToClipboard(state.activeTempEmail.address, 'Alamat email disalin ke clipboard!');
    }
  });

  // Gmail Generator Actions
  document.getElementById('gmail-type').addEventListener('change', (e) => {
    const isPlus = e.target.value === 'plus' || e.target.value === 'both';
    document.getElementById('gmail-plus-options').style.display = isPlus ? 'flex' : 'none';
  });
  
  document.getElementById('btn-generate-aliases').addEventListener('click', handleGmailAliasGeneration);
  // NOTE: btn-copy-aliases & btn-download-aliases are bound inside renderAliasResults()
  // because those elements only exist after alias generation. Binding here would crash.

  // Developer API Language switching — use event delegation on document so it works
  // even if buttons are dynamically inserted or the tab was not visible at load time.
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('.api-nav-btn');
    if (btn) {
      const lang = btn.getAttribute('data-lang');
      if (lang) switchApiLanguage(lang);
    }
  });
  
  document.getElementById('btn-copy-code').addEventListener('click', () => {
    const code = document.getElementById('code-display').textContent;
    copyToClipboard(code, 'Skrip integrasi disalin!');
  });

  // Render Initial Sidebar List
  renderTempEmailList();
  renderActiveEmailDisplay();
  updateCodeSnippet();
}

// Switch between tabs
function switchTab(tabName) {
  state.activeTab = tabName;
  
  // Update UI active buttons
  document.querySelectorAll('.tab-btn').forEach(btn => {
    if (btn.getAttribute('data-tab') === tabName) {
      btn.classList.add('active');
    } else {
      btn.classList.remove('active');
    }
  });
  
  // Update Panels
  document.querySelectorAll('.tab-panel').forEach(panel => {
    if (panel.id === `${tabName}-panel`) {
      panel.classList.add('active');
    } else {
      panel.classList.remove('active');
    }
  });
}

// Fetch available domains from 1secmail
async function fetchDomains() {
  try {
    const response = await fetch(`${API_BASE_URL}?action=getDomainList`);
    if (!response.ok) throw new Error('Network error fetching domains');
    const data = await response.json();
    state.domains = data.length > 0 ? data : DEFAULT_DOMAINS;
  } catch (error) {
    console.warn('Gagal memuat domain dari API, menggunakan domain fallback.', error);
    state.domains = DEFAULT_DOMAINS;
  }
  
  // Populate Domain Selectors in UI
  populateDomainSelectors();
}

function populateDomainSelectors() {
  const tempDomainSelect = document.getElementById('custom-temp-domain');
  const gmailDomainSelect = document.getElementById('gmail-domain');
  
  // Clear existing
  tempDomainSelect.innerHTML = '';
  
  state.domains.forEach(domain => {
    const option = document.createElement('option');
    option.value = domain;
    option.textContent = `@${domain}`;
    tempDomainSelect.appendChild(option);
  });
  
  // Gmail domain stays locked or default to gmail.com/googlemail.com
  gmailDomainSelect.innerHTML = `
    <option value="gmail.com">@gmail.com</option>
    <option value="googlemail.com">@googlemail.com</option>
  `;
}

// Generate Temporary Mail
async function generateTempEmail(isRandom = true) {
  let login = '';
  let domain = '';
  
  if (isRandom) {
    // Generate random login name (12 lowercase letters/numbers)
    const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
    for (let i = 0; i < 12; i++) {
      login += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    // Select random domain
    domain = state.domains.length > 0 ? state.domains[Math.floor(Math.random() * state.domains.length)] : DEFAULT_DOMAINS[0];
  } else {
    const customPrefixInput = document.getElementById('custom-temp-prefix');
    login = customPrefixInput.value.trim().toLowerCase();
    
    // Validate custom prefix (alphanumeric only, 3-20 chars)
    const regex = /^[a-z0-9_.-]{3,30}$/;
    if (!regex.test(login)) {
      showToast('Prefix tidak valid! (3-30 karakter, huruf kecil, angka, titik, strip atau underscore)', 'error');
      return;
    }
    
    domain = document.getElementById('custom-temp-domain').value;
    customPrefixInput.value = ''; // Reset input
  }
  
  const emailAddress = `${login}@${domain}`;
  
  // Check duplicates
  if (state.tempEmails.some(e => e.address === emailAddress)) {
    showToast('Alamat email ini sudah ada di daftar Anda!', 'info');
    selectTempEmail(emailAddress);
    return;
  }
  
  const newEmail = {
    address: emailAddress,
    login: login,
    domain: domain,
    createdAt: Date.now()
  };
  
  state.tempEmails.unshift(newEmail); // Add to beginning
  state.activeTempEmail = newEmail;
  
  saveStateToStorage();
  renderTempEmailList();
  renderActiveEmailDisplay();
  
  // Start polling
  startInboxPolling();
  
  showToast(`Email baru berhasil dibuat: ${emailAddress}`, 'success');
}

// Select a temporary email from sidebar
function selectTempEmail(address) {
  const selected = state.tempEmails.find(e => e.address === address);
  if (!selected) return;
  
  state.activeTempEmail = selected;
  state.messages = [];
  state.activeMessage = null;
  
  saveStateToStorage();
  renderTempEmailList();
  renderActiveEmailDisplay();
  
  // Reset and restart polling
  startInboxPolling();
  
  showToast(`Aktif: ${address}`, 'info');
}

// Delete temporary email
function deleteTempEmail(address, event) {
  if (event) event.stopPropagation(); // Avoid selecting deleted item
  
  state.tempEmails = state.tempEmails.filter(e => e.address !== address);
  
  if (state.activeTempEmail && state.activeTempEmail.address === address) {
    state.activeTempEmail = state.tempEmails.length > 0 ? state.tempEmails[0] : null;
    state.messages = [];
    state.activeMessage = null;
  }
  
  saveStateToStorage();
  renderTempEmailList();
  renderActiveEmailDisplay();
  
  if (state.activeTempEmail) {
    startInboxPolling();
  } else {
    stopInboxPolling();
  }
  
  showToast('Email dihapus.', 'info');
}

// Render temporary emails in sidebar
function renderTempEmailList() {
  const container = document.getElementById('temp-email-list');
  container.innerHTML = '';
  
  if (state.tempEmails.length === 0) {
    container.innerHTML = `<div class="creator-info" style="padding: 10px; opacity:0.6;">Belum ada email aktif. Buat satu di atas!</div>`;
    return;
  }
  
  state.tempEmails.forEach(email => {
    const item = document.createElement('div');
    item.className = `email-item ${state.activeTempEmail && state.activeTempEmail.address === email.address ? 'active' : ''}`;
    item.addEventListener('click', () => selectTempEmail(email.address));
    
    // Calculate time created
    const timeString = new Date(email.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    
    item.innerHTML = `
      <div class="email-info">
        <div class="email-address" title="${email.address}">${email.address}</div>
        <div class="email-meta">
          <span class="pulse-dot"></span>
          <span>Aktif</span>
          <span style="opacity:0.5; margin-left: auto;">${timeString}</span>
        </div>
      </div>
      <button class="btn-delete-email" title="Hapus email">
        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
        </svg>
      </button>
    `;
    
    // Add delete handler
    item.querySelector('.btn-delete-email').addEventListener('click', (e) => deleteTempEmail(email.address, e));
    
    container.appendChild(item);
  });
}

// Active Mail display state in Main Panel
function renderActiveEmailDisplay() {
  const inboxContainer = document.getElementById('inbox-view-container');
  
  if (!state.activeTempEmail) {
    inboxContainer.innerHTML = `
      <div class="card" style="align-items: center; justify-content: center; height: 350px; text-align: center;">
        <svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" fill="none" viewBox="0 0 24 24" stroke="var(--text-muted)" style="opacity: 0.3;">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M3 19v-8.93a2 2 0 01.89-1.664l8-5.333a2 2 0 012.22 0l8 5.333A2 2 0 0121 10.07V19M3 19a2 2 0 002 2h14a2 2 0 002-2M3 19l6.75-4.5M21 19l-6.75-4.5M3 10l6.75 4.5M21 10l-6.75 4.5m0 0l-2.25-1.5a2 2 0 00-2.22 0l-2.25 1.5" />
        </svg>
        <h3 style="margin-top: 16px;">Tidak ada email temporary aktif</h3>
        <p style="color: var(--text-secondary); max-width: 320px; font-size: 0.875rem; margin-top: 6px;">Silakan generate email acak atau custom di bilah samping kiri untuk mulai menerima email.</p>
      </div>
    `;
    return;
  }
  
  // Reconstruct inbox HTML structure
  inboxContainer.innerHTML = `
    <div class="inbox-view">
      <!-- Message List Card -->
      <div class="card inbox-list-card">
        <div class="inbox-list-header">
          <div class="card-title">
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0a2 2 0 01-2 2H6a2 2 0 01-2-2m16 0l-8 5-8-5" />
            </svg>
            <span>Kotak Masuk</span>
          </div>
          <span class="status-badge active" id="polling-badge">
            <span class="pulse-dot"></span> Mendengarkan...
          </span>
        </div>
        <div style="font-size:0.8rem; background:rgba(0,0,0,0.15); border:1px solid var(--border-color); padding:8px 12px; border-radius:8px; word-break:break-all;">
          <strong style="color:var(--color-primary);">Active:</strong> ${state.activeTempEmail.address}
        </div>
        <div class="inbox-messages" id="inbox-messages-list">
          <!-- Loading skeleton or messages render here -->
        </div>
      </div>
      
      <!-- Message Details Card -->
      <div class="card inbox-detail-card" id="inbox-message-detail">
        <div class="inbox-empty-state">
          <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M15 15l-2 5L9 9l11 4-5 2zm0 0l5 5M7.188 2.239l.777 2.897M5.136 7.965l-2.898-.777M13.95 4.05l-2.122 2.122m-5.657 5.656l-2.12 2.122" />
          </svg>
          <p>Pilih pesan dari kotak masuk untuk membacanya.</p>
        </div>
      </div>
    </div>
  `;
  
  renderMessagesList();
}

// Start API Polling for messages
function startInboxPolling() {
  stopInboxPolling(); // Clear existing
  
  if (!state.activeTempEmail) return;
  
  // Fetch immediately
  refreshInbox(false);
  
  // Set interval to poll every 6 seconds
  state.pollingIntervalId = setInterval(() => {
    refreshInbox(true); // background silent pull
  }, 6000);
}

function stopInboxPolling() {
  if (state.pollingIntervalId) {
    clearInterval(state.pollingIntervalId);
    state.pollingIntervalId = null;
  }
}

// Pull fresh emails from API
async function refreshInbox(isSilent = false) {
  if (!state.activeTempEmail) return;
  
  const login = state.activeTempEmail.login;
  const domain = state.activeTempEmail.domain;
  
  const listContainer = document.getElementById('inbox-messages-list');
  const badge = document.getElementById('polling-badge');
  
  if (!isSilent && listContainer) {
    // Show skeleton loader
    listContainer.innerHTML = `
      <div class="skeleton" style="height: 60px; margin-bottom: 8px;"></div>
      <div class="skeleton" style="height: 60px; margin-bottom: 8px;"></div>
      <div class="skeleton" style="height: 60px;"></div>
    `;
  }
  
  if (badge) {
    badge.className = 'status-badge active';
    badge.innerHTML = '<span class="pulse-dot"></span> Memeriksa...';
  }
  
  try {
    const response = await fetch(`${API_BASE_URL}?action=getMessages&login=${login}&domain=${domain}`);
    if (!response.ok) throw new Error('API request failed');
    const data = await response.json();
    
    // Check if new emails arrived to throw a Toast
    if (state.messages.length > 0 && data.length > state.messages.length) {
      // Find what message is new
      const currentIds = state.messages.map(m => m.id);
      const newMessages = data.filter(m => !currentIds.includes(m.id));
      newMessages.forEach(m => {
        showToast(`Email baru masuk: "${m.subject}" dari ${m.from}`, 'success');
      });
    }
    
    state.messages = data;
    renderMessagesList();
  } catch (error) {
    console.error('Error fetching messages:', error);
    if (!isSilent) {
      showToast('Gagal memuat pesan dari API.', 'error');
    }
  } finally {
    if (badge) {
      badge.className = 'status-badge active';
      badge.innerHTML = '<span class="pulse-dot"></span> Mendengarkan...';
    }
  }
}

// Render message lists
function renderMessagesList() {
  const listContainer = document.getElementById('inbox-messages-list');
  if (!listContainer) return;
  
  if (state.messages.length === 0) {
    listContainer.innerHTML = `
      <div class="inbox-empty-state">
        <svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0a2 2 0 01-2 2H6a2 2 0 01-2-2m16 0l-8 5-8-5" />
        </svg>
        <p style="font-size:0.8125rem;">Kotak masuk kosong.<br>Menunggu email baru...</p>
      </div>
    `;
    return;
  }
  
  listContainer.innerHTML = '';
  
  state.messages.forEach(msg => {
    const item = document.createElement('div');
    item.className = `message-item ${state.activeMessage && state.activeMessage.id === msg.id ? 'active' : ''}`;
    item.addEventListener('click', () => loadMessageDetail(msg.id));
    
    item.innerHTML = `
      <span class="message-sender" title="${msg.from}">${msg.from}</span>
      <span class="message-subject" title="${msg.subject}">${msg.subject || '(Tanpa Subjek)'}</span>
      <span class="message-time">${msg.date}</span>
    `;
    listContainer.appendChild(item);
  });
}

// Fetch single message detail
async function loadMessageDetail(id) {
  if (!state.activeTempEmail) return;
  
  const login = state.activeTempEmail.login;
  const domain = state.activeTempEmail.domain;
  
  const detailContainer = document.getElementById('inbox-message-detail');
  
  detailContainer.innerHTML = `
    <div style="display:flex; flex-direction:column; gap:16px; height:100%; justify-content:center;">
      <div class="skeleton" style="height: 30px; width: 60%;"></div>
      <div class="skeleton" style="height: 20px; width: 40%;"></div>
      <div class="skeleton" style="flex:1;"></div>
    </div>
  `;
  
  try {
    const response = await fetch(`${API_BASE_URL}?action=readMessage&login=${login}&domain=${domain}&id=${id}`);
    if (!response.ok) throw new Error('API message read failed');
    const msg = await response.json();
    
    state.activeMessage = msg;
    
    // Highlight list item
    document.querySelectorAll('.message-item').forEach(item => {
      // Find match and toggle class
      refreshActiveMessageHighlight();
    });
    
    // Render Detail Panel
    renderMessageDetail();
  } catch (error) {
    console.error('Error fetching message details:', error);
    showToast('Gagal memuat isi pesan.', 'error');
    detailContainer.innerHTML = `
      <div class="inbox-empty-state" style="color:var(--color-danger);">
        <p>Gagal memuat pesan. Hubungan terputus.</p>
      </div>
    `;
  }
}

function refreshActiveMessageHighlight() {
  const items = document.querySelectorAll('.message-item');
  if (items.length === 0 || !state.activeMessage) return;
  
  state.messages.forEach((msg, index) => {
    if (items[index]) {
      if (msg.id === state.activeMessage.id) {
        items[index].classList.add('active');
      } else {
        items[index].classList.remove('active');
      }
    }
  });
}

function renderMessageDetail() {
  const detailContainer = document.getElementById('inbox-message-detail');
  if (!detailContainer || !state.activeMessage) return;
  
  const msg = state.activeMessage;
  
  // Format attachments
  let attachmentsHtml = '';
  if (msg.attachments && msg.attachments.length > 0) {
    attachmentsHtml = `
      <div class="inbox-attachments">
        <div class="attachments-title">
          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
          </svg>
          <span>Lampiran (${msg.attachments.length})</span>
        </div>
        <div class="attachment-list">
          ${msg.attachments.map(att => {
            const downloadUrl = `${API_BASE_URL}?action=download&login=${state.activeTempEmail.login}&domain=${state.activeTempEmail.domain}&id=${msg.id}&file=${encodeURIComponent(att.filename)}`;
            return `
              <a href="${downloadUrl}" class="attachment-chip" target="_blank">
                <span>${att.filename}</span>
                <span style="opacity: 0.6; font-size: 0.7rem;">(${(att.size / 1024).toFixed(1)} KB)</span>
              </a>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }
  
  detailContainer.innerHTML = `
    <div class="inbox-detail-header">
      <div class="detail-subject">${msg.subject || '(Tanpa Subjek)'}</div>
      <div class="detail-meta">
        <div class="detail-meta-label">Dari:</div>
        <div class="detail-meta-value"><strong>${msg.from}</strong></div>
        <div class="detail-meta-label">Tanggal:</div>
        <div class="detail-meta-value">${msg.date}</div>
      </div>
    </div>
    
    <div class="inbox-detail-body" id="message-body-content">
      <!-- Web content goes here -->
    </div>
    
    ${attachmentsHtml}
  `;

  // Safely inject body content
  // Since 1secmail returns HTML emails, we render them inside an iframe or as safe HTML
  const bodyContentContainer = document.getElementById('message-body-content');
  
  if (msg.htmlBody) {
    const iframe = document.createElement('iframe');
    iframe.className = 'email-content-frame';
    bodyContentContainer.appendChild(iframe);
    
    // Inject HTML content into iframe
    const doc = iframe.contentDocument || iframe.contentWindow.document;
    doc.open();
    // Wrap with base styles if needed
    doc.write(`
      <html>
        <head>
          <style>
            body { 
              font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
              font-size: 14px; 
              line-height: 1.5; 
              color: #334155; 
              padding: 12px;
              margin: 0;
            }
            a { color: #4f46e5; }
            img { max-width: 100%; height: auto; }
          </style>
        </head>
        <body>
          ${msg.htmlBody}
        </body>
      </html>
    `);
    doc.close();
  } else {
    // Fallback to textBody
    const pre = document.createElement('pre');
    pre.style.whiteSpace = 'pre-wrap';
    pre.style.wordBreak = 'break-word';
    pre.style.fontFamily = 'inherit';
    pre.style.fontSize = '0.9rem';
    pre.textContent = msg.body || msg.textBody || '(Pesan Kosong)';
    bodyContentContainer.appendChild(pre);
  }
}

// Gmail Unlimited Alias Generator Algorithms
function handleGmailAliasGeneration() {
  const emailInput = document.getElementById('gmail-base').value.trim();
  
  if (!emailInput) {
    showToast('Masukkan alamat Gmail dasar Anda!', 'error');
    return;
  }
  
  // Validate email domain structure
  const atIdx = emailInput.indexOf('@');
  if (atIdx === -1) {
    showToast('Format email tidak valid (harus mengandung @gmail.com atau @googlemail.com)', 'error');
    return;
  }
  
  const localPart = emailInput.substring(0, atIdx).toLowerCase().replace(/\./g, ''); // strip existing dots for fresh variations
  const inputDomain = emailInput.substring(atIdx + 1).toLowerCase();
  
  if (inputDomain !== 'gmail.com' && inputDomain !== 'googlemail.com') {
    showToast('Gunakan domain Gmail (@gmail.com / @googlemail.com) untuk trik tanpa limit ini!', 'warning');
  }
  
  const type = document.getElementById('gmail-type').value;
  let aliases = [];
  
  if (type === 'dot') {
    aliases = generateDotTrick(localPart, inputDomain);
  } else if (type === 'plus') {
    const plusPrefix = document.getElementById('gmail-plus-prefix').value.trim() || 'app';
    const count = parseInt(document.getElementById('gmail-plus-count').value) || 10;
    aliases = generatePlusTrick(localPart, inputDomain, plusPrefix, count);
  } else if (type === 'both') {
    const plusPrefix = document.getElementById('gmail-plus-prefix').value.trim() || 'app';
    const count = parseInt(document.getElementById('gmail-plus-count').value) || 10;
    
    // Generate dot variations first
    const dotAliases = generateDotTrick(localPart, inputDomain);
    // Take a small sample of dot variations if too many, to apply plus on them
    const sampleSize = Math.min(dotAliases.length, 50);
    
    for (let i = 0; i < sampleSize; i++) {
      const dotLocal = dotAliases[i].split('@')[0];
      const plusSet = generatePlusTrick(dotLocal, inputDomain, plusPrefix, count);
      aliases.push(...plusSet);
    }
  }
  
  state.generatedAliases = aliases;
  renderAliasResults();
  
  showToast(`Selesai! ${aliases.length} variasi email dibuat.`, 'success');
}

// Recursive Dot Trick Generator
function generateDotTrick(local, domain) {
  let results = [];
  
  // Helper function for backtracking dot placements
  function recurse(index, currentStr) {
    if (index === local.length - 1) {
      results.push(currentStr + local[index] + '@' + domain);
      return;
    }
    
    // Path 1: Don't add dot
    recurse(index + 1, currentStr + local[index]);
    
    // Path 2: Add dot
    recurse(index + 1, currentStr + local[index] + '.');
  }
  
  // Start recursion
  if (local.length > 0) {
    // Warn if length will cause performance issues
    const totalPossible = Math.pow(2, local.length - 1);
    if (totalPossible > MAX_DOT_VARIATIONS) {
      showToast(`Total variasi adalah ${totalPossible.toLocaleString()}. Dibatasi menjadi ${MAX_DOT_VARIATIONS} pertama untuk performa.`, 'warning');
    }
    
    // We can also implement a loop or modify recursion to cap results
    // Let's cap results inside the recursion by checking length
    
    function recurseCapped(index, currentStr) {
      if (results.length >= MAX_DOT_VARIATIONS) return;
      
      if (index === local.length - 1) {
        results.push(currentStr + local[index] + '@' + domain);
        return;
      }
      
      recurseCapped(index + 1, currentStr + local[index]);
      recurseCapped(index + 1, currentStr + local[index] + '.');
    }
    
    recurseCapped(0, '');
  }
  
  return results;
}

// Plus Trick Generator
function generatePlusTrick(local, domain, prefix, count) {
  const results = [];
  const startNum = 1;
  
  for (let i = 0; i < count; i++) {
    // Format: username+prefix1@gmail.com, username+prefix2@gmail.com...
    results.push(`${local}+${prefix}${startNum + i}@${domain}`);
  }
  
  return results;
}

// Render generated aliases
function renderAliasResults() {
  const container = document.getElementById('alias-results-container');
  
  if (state.generatedAliases.length === 0) {
    container.innerHTML = `
      <div class="card results-card" style="align-items: center; justify-content: center;">
        <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" fill="none" viewBox="0 0 24 24" stroke="var(--text-muted)" style="opacity: 0.3;">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
        </svg>
        <p style="color: var(--text-secondary); margin-top: 12px;">Daftar alias kosong. Klik tombol 'Generate List' di atas!</p>
      </div>
    `;
    return;
  }
  
  container.innerHTML = `
    <div class="card results-card">
      <div class="results-header">
        <div class="card-title">
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
          </svg>
          <span>Hasil Variasi Email</span>
          <span class="results-count">${state.generatedAliases.length.toLocaleString()} Alamat</span>
        </div>
        <div class="results-actions">
          <button class="btn btn-secondary btn-sm" id="btn-copy-aliases">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3" />
            </svg>
            Salin Semua
          </button>
          <button class="btn btn-primary btn-sm" id="btn-download-aliases">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
            Unduh (.txt)
          </button>
        </div>
      </div>
      
      <div class="results-list-wrapper">
        <table class="alias-table">
          <thead>
            <tr>
              <th width="80px">No.</th>
              <th>Alamat Email Alias</th>
              <th width="100px" style="text-align:right;">Opsi</th>
            </tr>
          </thead>
          <tbody>
            ${state.generatedAliases.map((email, idx) => `
              <tr>
                <td>${idx + 1}</td>
                <td class="alias-address" id="alias-${idx}">${email}</td>
                <td class="alias-actions">
                  <button class="btn-table-icon" onclick="copyToClipboard('${email}', 'Salin: ${email}')" title="Salin email">
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2" />
                    </svg>
                  </button>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  // Bind events again because we rewrote innerHTML
  document.getElementById('btn-copy-aliases').addEventListener('click', copyAllAliases);
  document.getElementById('btn-download-aliases').addEventListener('click', downloadAllAliases);
}

// Copy single copy helper
function copyToClipboard(text, successMsg = 'Teks disalin ke clipboard!') {
  navigator.clipboard.writeText(text).then(() => {
    showToast(successMsg, 'success');
  }).catch(err => {
    console.error('Failed to copy text: ', err);
    showToast('Gagal menyalin teks.', 'error');
  });
}

// Copy all generated aliases
function copyAllAliases() {
  if (state.generatedAliases.length === 0) return;
  const bulkText = state.generatedAliases.join('\n');
  copyToClipboard(bulkText, `Berhasil menyalin ${state.generatedAliases.length} alamat email!`);
}

// Download list as text file
function downloadAllAliases() {
  if (state.generatedAliases.length === 0) return;
  const bulkText = state.generatedAliases.join('\n');
  
  const blob = new Blob([bulkText], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  
  const a = document.createElement('a');
  a.href = url;
  a.download = `infinitymail_aliases_${Date.now()}.txt`;
  document.body.appendChild(a);
  a.click();
  
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  
  showToast('Daftar email berhasil diunduh!', 'success');
}

// Developer Code Snippets Drawer
function switchApiLanguage(lang) {
  state.apiLanguage = lang;
  
  document.querySelectorAll('.api-nav-btn').forEach(btn => {
    if (btn.getAttribute('data-lang') === lang) {
      btn.classList.add('active');
    } else {
      btn.classList.remove('active');
    }
  });
  
  updateCodeSnippet();
}

function updateCodeSnippet() {
  const codeDisplay = document.getElementById('code-display');
  const codeTitle = document.getElementById('code-title-text');
  
  let code = '';
  let filename = '';
  
  if (state.apiLanguage === 'python') {
    filename = 'mail_poll.py';
    code = `import requests
import time
import re

# 1. Pilih nama user acak & domain 1secmail
email_user = "startup_bot_" + str(int(time.time()))
email_domain = "1secmail.com" # Pilihan: 1secmail.com, 1secmail.org, 1secmail.net
email_address = f"{email_user}@{email_domain}"
print(f"[+] Email Otomasi Anda: {email_address}")

# 2. Fungsi polling untuk menangkap email masuk (OTP / Link Verifikasi)
def dapatkan_kode_otp(user, domain, timeout_seconds=120, interval=5):
    url = f"https://www.1secmail.com/api/v1/?action=getMessages&login={user}&domain={domain}"
    waktu_mulai = time.time()
    print("[-] Menunggu email verifikasi masuk...")
    
    while time.time() - waktu_mulai < timeout_seconds:
        try:
            response = requests.get(url).json()
            if response:
                for pesan in response:
                    # Ambil detil isi pesan
                    detail_url = f"https://www.1secmail.com/api/v1/?action=readMessage&login={user}&domain={domain}&id={pesan['id']}"
                    detail_msg = requests.get(detail_url).json()
                    body_teks = detail_msg.get('body', '')
                    
                    print(f"[!] Email diterima dari: {pesan['from']}")
                    print(f"[!] Subjek: {pesan['subject']}")
                    
                    # Regex untuk menangkap angka OTP 4-6 digit
                    cocok_otp = re.search(r'\\b\\d{4,6}\\b', body_teks)
                    if cocok_otp:
                        return cocok_otp.group(0)
                        
                    # Atau menangkap link verifikasi jika perlu:
                    # cocok_link = re.search(r'https?://\\S+', body_teks)
                    # if cocok_link: return cocok_link.group(0)
                    
        except Exception as e:
            print(f"[x] Error: {e}")
            
        time.sleep(interval)
    print("[x] Waktu habis. Tidak ada email verifikasi yang diterima.")
    return None

# Jalankan polling otomatis
otp = dapatkan_kode_otp(email_user, email_domain)
if otp:
    print(f"[+] KODE VERIFIKASI DITEMUKAN: {otp}")
else:
    print("[x] Gagal mengambil kode verifikasi.")`;
  } else if (state.apiLanguage === 'nodejs') {
    filename = 'mail_poll.js';
    code = `const fetch = require('node-fetch'); // Install dengan: npm install node-fetch (bila Node < 18)

// 1. Definisikan email target
const emailUser = "startup_bot_" + Date.now();
const emailDomain = "1secmail.com";
const emailAddress = \`\${emailUser}@\${emailDomain}\`;
console.log(\`[+] Email Otomasi Anda: \${emailAddress}\`);

// 2. Fungsi polling
async function dapatkanKodeOTP(user, domain, timeoutMs = 120000, intervalMs = 5000) {
  const url = \`https://www.1secmail.com/api/v1/?action=getMessages&login=\${user}&domain=\${domain}\`;
  const startTime = Date.now();
  console.log("[-] Menunggu email verifikasi masuk...");

  while (Date.now() - startTime < timeoutMs) {
    try {
      const response = await fetch(url).then(res => res.json());
      if (response && response.length > 0) {
        for (const pesan of response) {
          // Ambil detil isi pesan
          const detailUrl = \`https://www.1secmail.com/api/v1/?action=readMessage&login=\${user}&domain=\${domain}&id=\${pesan.id}\`;
          const detail = await fetch(detailUrl).then(res => res.json());
          const bodyTeks = detail.body || detail.textBody || '';
          
          console.log(\`[!] Email diterima dari: \${pesan.from}\`);
          console.log(\`[!] Subjek: \${pesan.subject}\`);

          // Match OTP angka 4-6 digit
          const cocokOtp = bodyTeks.match(/\\b\\d{4,6}\\b/);
          if (cocokOtp) {
            return cocokOtp[0];
          }
        }
      }
    } catch (err) {
      console.error(\`[x] Error: \${err.message}\`);
    }
    
    // Tunggu sesuai interval
    await new Promise(resolve => setTimeout(resolve, intervalMs));
  }
  
  console.log("[x] Waktu habis. Tidak ada email verifikasi yang diterima.");
  return null;
}

// Jalankan polling otomatis
dapatkanKodeOTP(emailUser, emailDomain).then(otp => {
  if (otp) {
    console.log(\`[+] KODE VERIFIKASI DITEMUKAN: \${otp}\`);
  } else {
    console.log("[x] Gagal mengambil kode verifikasi.");
  }
});`;
  } else if (state.apiLanguage === 'curl') {
    filename = 'endpoints.sh';
    code = `# 1. Dapatkan daftar domain aktif
curl -s "https://www.1secmail.com/api/v1/?action=getDomainList"

# 2. Dapatkan daftar pesan (Kotak Masuk) untuk username "demo" dan domain "1secmail.com"
# Ganti login dan domain sesuai email otomasi Anda
curl -s "https://www.1secmail.com/api/v1/?action=getMessages&login=demo&domain=1secmail.com"

# 3. Baca pesan spesifik berdasarkan Message ID (contoh: 2138923)
curl -s "https://www.1secmail.com/api/v1/?action=readMessage&login=demo&domain=1secmail.com&id=2138923"

# 4. Unduh file lampiran jika ada
# Masukkan parameter id dan file (nama file yang ingin diunduh)
curl -o "unduhan_file.zip" "https://www.1secmail.com/api/v1/?action=download&login=demo&domain=1secmail.com&id=2138923&file=file.zip"`;
  } else if (state.apiLanguage === 'gmail-python') {
    filename = 'gmail_imap_poll.py';
    code = `import imaplib
import email
import re
import time

# ================= GMAIL CONFIGURATION =================
# Username Gmail asli Anda
GMAIL_USER = "email_asli_anda@gmail.com"
# Gunakan "App Password" (Sandi Aplikasi) 16 karakter dari Google Account Security
# Cara buat: Buka Google Account -> Security -> 2-Step Verification -> App Passwords
GMAIL_APP_PASSWORD = "abcd efgh ijkl mnop"
# =======================================================

def dapatkan_otp_gmail(target_alias, timeout_seconds=120, interval=5):
    """
    Menghubungkan ke kotak masuk Gmail asli Anda via IMAP dan mencari email
    yang dikirim ke target alias tertentu (contoh: email_asli_anda+alias123@gmail.com)
    untuk mendapatkan kode OTP 4-6 digit secara otomatis.
    """
    print(f"[-] Menghubungkan ke imap.gmail.com...")
    waktu_mulai = time.time()
    
    while time.time() - waktu_mulai < timeout_seconds:
        try:
            # Login ke Gmail IMAP menggunakan SSL
            mail = imaplib.IMAP4_SSL("imap.gmail.com")
            mail.login(GMAIL_USER, GMAIL_APP_PASSWORD)
            mail.select("inbox")
            
            # Cari email belum terbaca (UNSEEN)
            status, data = mail.search(None, 'UNSEEN')
            if status == 'OK':
                email_ids = data[0].split()
                # Loop dari email paling baru
                for email_id in reversed(email_ids):
                    status, msg_data = mail.fetch(email_id, '(RFC822)')
                    if status == 'OK':
                        raw_email = msg_data[0][1]
                        msg = email.message_from_bytes(raw_email)
                        
                        # Pastikan email dikirim ke alamat alias yang tepat
                        penerima = msg.get("To", "")
                        if target_alias in penerima:
                            # Ambil isi email
                            body_teks = ""
                            if msg.is_multipart():
                                for bagian in msg.walk():
                                    if bagian.get_content_type() == "text/plain":
                                        body_teks = bagian.get_payload(decode=True).decode()
                                        break
                            else:
                                body_teks = msg.get_payload(decode=True).decode()
                            
                            print(f"[!] Email masuk ke {target_alias} ditemukan!")
                            print(f"[!] Dari: {msg.get('From')} | Subjek: {msg.get('Subject')}")
                            
                            # Cari OTP angka 4-6 digit
                            cocok_otp = re.search(r'\\b\\d{4,6}\\b', body_teks)
                            if cocok_otp:
                                # Tandai email sebagai terbaca (seen) agar tidak diproses ganda
                                mail.store(email_id, '+FLAGS', '\\\\Seen')
                                mail.logout()
                                return cocok_otp.group(0)
            mail.logout()
        except Exception as e:
            print(f"[x] Error IMAP: {e}")
            
        time.sleep(interval)
        
    print("[x] Waktu habis. OTP tidak ditemukan.")
    return None

# Contoh pemanggilan untuk alias Gmail Anda:
# email_registrasi = "email_asli_anda+bot789@gmail.com"
# otp = dapatkan_otp_gmail(email_registrasi)
# print(f"[+] KODE VERIFIKASI GMAIL: {otp}")`;
  } else if (state.apiLanguage === 'gmail-nodejs') {
    filename = 'gmail_imap_poll.js';
    code = `const Imap = require('imap'); // Install dengan: npm install imap
const { simpleParser } = require('mailparser'); // Install dengan: npm install mailparser

// ================= GMAIL CONFIGURATION =================
const config = {
  user: 'email_asli_anda@gmail.com',
  password: 'abcd efgh ijkl mnop', // Sandi Aplikasi Google (16-karakter)
  host: 'imap.gmail.com',
  port: 993,
  tls: true,
  tlsOptions: { rejectUnauthorized: false }
};
// =======================================================

function dapatkanOTPGmail(targetAlias, timeoutMs = 120000) {
  return new Promise((resolve, reject) => {
    const imap = new Imap(config);
    const startTime = Date.now();
    let intervalId;

    const checkEmails = () => {
      if (Date.now() - startTime > timeoutMs) {
        clearInterval(intervalId);
        imap.end();
        return resolve(null);
      }

      imap.once('ready', () => {
        imap.openBox('INBOX', false, (err, box) => {
          if (err) { imap.end(); return; }
          
          // Cari email belum terbaca (UNSEEN)
          imap.search(['UNSEEN'], (err, results) => {
            if (err || !results.length) { imap.end(); return; }
            
            // Ambil email belum terbaca paling baru
            const f = imap.fetch(results.slice(-1), { bodies: '' });
            f.on('message', (msg) => {
              msg.on('body', (stream) => {
                simpleParser(stream, async (err, parsed) => {
                  if (err) return;
                  
                  const toAddress = parsed.to.text;
                  const bodyText = parsed.text || '';
                  
                  // Periksa apakah penerimanya adalah email alias target
                  if (toAddress.includes(targetAlias)) {
                    const matches = bodyText.match(/\\b\\d{4,6}\\b/);
                    if (matches) {
                      clearInterval(intervalId);
                      imap.end();
                      resolve(matches[0]);
                    }
                  }
                });
              });
            });
            
            f.once('end', () => { imap.end(); });
          });
        });
      });

      imap.once('error', (err) => {
        console.error('IMAP error:', err);
      });

      imap.connect();
    };

    // Mulai memeriksa secara berkala
    checkEmails();
    intervalId = setInterval(checkEmails, 10000);
  });
}

// Contoh pemanggilan untuk alias Gmail Anda:
// dapatkanOTPGmail("email_asli_anda+bot789@gmail.com").then(otp => {
//   console.log("[+] KODE VERIFIKASI GMAIL:", otp);
// });`;
  }
  
  codeTitle.textContent = filename;
  codeDisplay.textContent = code;
}

// Toast Notifications System
function showToast(message, type = 'success') {
  const container = document.getElementById('toast-container');
  
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  
  // Icon based on type
  let icon = '';
  if (type === 'success') {
    icon = `
      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="var(--color-success)">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M5 13l4 4L19 7" />
      </svg>
    `;
  } else if (type === 'error') {
    icon = `
      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="var(--color-danger)">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
      </svg>
    `;
  } else {
    icon = `
      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="var(--color-primary)">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    `;
  }
  
  toast.innerHTML = `
    ${icon}
    <div style="flex:1;">${message}</div>
  `;
  
  container.appendChild(toast);
  
  // Remove after 3.5s
  setTimeout(() => {
    toast.classList.add('fade-out');
    toast.addEventListener('animationend', () => {
      toast.remove();
    });
  }, 3500);
}
