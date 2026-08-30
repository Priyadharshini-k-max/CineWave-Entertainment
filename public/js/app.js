// Customer Portal & Global Application Logic with Dynamic User Session & Clean Placeholders

let metaData = { theatres: [], movies: [], shows: [] };
let activePersona = 'customer';
let currentUserSession = null;

// Pre-defined Accounts Matrix
const userAccounts = {
  'customer@cinewave.com': {
    email: 'customer@cinewave.com',
    password: 'user123',
    name: 'Customer Account',
    role: 'Customer (Enjoyer)',
    persona: 'customer',
    avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Customer'
  },
  'staff@cinewave.com': {
    email: 'staff@cinewave.com',
    password: 'staff123',
    name: 'Alex Mercer',
    role: 'Theatre Staff (Worker)',
    persona: 'staff',
    avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=AlexStaff'
  },
  'manager@cinewave.com': {
    email: 'manager@cinewave.com',
    password: 'manager123',
    name: 'Samantha Reed',
    role: 'Booking Manager (Owner)',
    persona: 'manager',
    avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=SamanthaManager'
  },
  'admin@cinewave.com': {
    email: 'admin@cinewave.com',
    password: 'admin123',
    name: 'Pega Engine Admin',
    role: 'System Admin',
    persona: 'system',
    avatar: 'https://api.dicebear.com/7.x/bottts/svg?seed=PegaEngineBot'
  }
};

document.addEventListener('DOMContentLoaded', () => {
  loadMetadata();
  checkExistingSession();
});

function checkExistingSession() {
  const saved = localStorage.getItem('cinewave_session');
  if (saved) {
    try {
      currentUserSession = JSON.parse(saved);
      applyUserSession(currentUserSession);
      return;
    } catch (e) {}
  }
  document.getElementById('loginOverlay').classList.add('active');
}

function handleLoginSubmit(e) {
  e.preventDefault();
  const email = document.getElementById('loginEmail').value.trim().toLowerCase();
  const password = document.getElementById('loginPassword').value;
  const errorMsg = document.getElementById('loginErrorMsg');

  const account = userAccounts[email];
  if (account && account.password === password) {
    errorMsg.style.display = 'none';
    currentUserSession = account;
    localStorage.setItem('cinewave_session', JSON.stringify(account));
    applyUserSession(account);
  } else {
    if (email.includes('@')) {
      const customUser = {
        email: email,
        password: password,
        name: email.split('@')[0],
        role: 'Customer (Enjoyer)',
        persona: 'customer',
        avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(email)}`
      };
      errorMsg.style.display = 'none';
      currentUserSession = customUser;
      localStorage.setItem('cinewave_session', JSON.stringify(customUser));
      applyUserSession(customUser);
    } else {
      errorMsg.style.display = 'block';
    }
  }
}

function quickLogin(roleKey) {
  const roleMap = {
    customer: 'customer@cinewave.com',
    staff: 'staff@cinewave.com',
    manager: 'manager@cinewave.com',
    admin: 'admin@cinewave.com'
  };
  const account = userAccounts[roleMap[roleKey]];
  if (account) {
    document.getElementById('loginErrorMsg').style.display = 'none';
    currentUserSession = account;
    localStorage.setItem('cinewave_session', JSON.stringify(account));
    applyUserSession(account);
  }
}

function applyUserSession(user) {
  document.getElementById('loginOverlay').classList.remove('active');

  const badge = document.getElementById('userSessionBadge');
  badge.style.display = 'flex';
  document.getElementById('userSessionAvatar').src = user.avatar;
  document.getElementById('userSessionName').textContent = user.name;
  document.getElementById('userSessionRole').textContent = user.role;

  // Dynamic Customer Hero Profile Header
  const heroName = document.getElementById('heroCustomerName');
  const heroAvatar = document.getElementById('heroCustomerAvatar');
  const navAvatar = document.getElementById('navAvatarCustomer');
  if (heroName) heroName.textContent = `${user.name} (${user.role})`;
  if (heroAvatar) heroAvatar.src = user.avatar;
  if (navAvatar) navAvatar.src = user.avatar;

  // Set form inputs dynamically based on user
  if (user.persona === 'customer') {
    document.getElementById('custName').value = user.name === 'Customer Account' ? '' : user.name;
    document.getElementById('custEmail').value = user.email === 'customer@cinewave.com' ? '' : user.email;
    document.getElementById('custPhone').value = '';
  }

  switchPersona(user.persona || 'customer');
}

function handleLogout() {
  localStorage.removeItem('cinewave_session');
  currentUserSession = null;
  document.getElementById('userSessionBadge').style.display = 'none';
  document.getElementById('loginForm').reset();
  document.getElementById('bookingForm').reset();
  document.getElementById('custName').value = '';
  document.getElementById('custEmail').value = '';
  document.getElementById('custPhone').value = '';
  document.getElementById('loginErrorMsg').style.display = 'none';
  document.getElementById('loginOverlay').classList.add('active');
}

function switchPersona(persona) {
  activePersona = persona;
  document.querySelectorAll('.persona-section').forEach(sec => sec.classList.remove('active'));
  document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));

  const targetSec = document.getElementById(`persona-${persona}`);
  if (targetSec) targetSec.classList.add('active');

  const btnMap = { customer: 'tab-customer', staff: 'tab-staff', manager: 'tab-manager', matrix: 'tab-matrix', system: 'tab-system' };
  const targetTab = document.getElementById(btnMap[persona]);
  if (targetTab) targetTab.classList.add('active');

  if (persona === 'customer') loadCustomerCases();
  if (persona === 'staff') loadStaffQueue();
  if (persona === 'manager') loadManagerDashboard();
  if (persona === 'system') loadAllLogs();
}

// 🤖 INTEGRATED PEGA AI ASSISTANT FUNCTIONS
function toggleAiWidget() {
  const windowElem = document.getElementById('aiWidgetWindow');
  windowElem.classList.toggle('active');
}

function sendQuickAiQuery(queryText) {
  document.getElementById('aiQueryInput').value = queryText;
  handleAiChatSubmit(new Event('submit'));
}

async function handleAiChatSubmit(e) {
  if (e) e.preventDefault();
  const input = document.getElementById('aiQueryInput');
  const query = input.value.trim();
  if (!query) return;

  const messagesBox = document.getElementById('aiChatMessages');

  const userMsgDiv = document.createElement('div');
  userMsgDiv.className = 'ai-msg user';
  userMsgDiv.innerHTML = `<div class="ai-bubble">${query}</div>`;
  messagesBox.appendChild(userMsgDiv);
  input.value = '';
  messagesBox.scrollTop = messagesBox.scrollHeight;

  const loadingDiv = document.createElement('div');
  loadingDiv.className = 'ai-msg bot';
  loadingDiv.innerHTML = `<div class="ai-bubble">Thinking... <i class="fa-solid fa-circle-notch fa-spin"></i></div>`;
  messagesBox.appendChild(loadingDiv);
  messagesBox.scrollTop = messagesBox.scrollHeight;

  try {
    const res = await fetch('/api/ai/query', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query })
    });
    const data = await res.json();
    loadingDiv.remove();

    const botMsgDiv = document.createElement('div');
    botMsgDiv.className = 'ai-msg bot';
    botMsgDiv.innerHTML = `<div class="ai-bubble">${data.reply}</div>`;
    messagesBox.appendChild(botMsgDiv);
    messagesBox.scrollTop = messagesBox.scrollHeight;
  } catch (err) {
    loadingDiv.remove();
    const errorMsgDiv = document.createElement('div');
    errorMsgDiv.className = 'ai-msg bot';
    errorMsgDiv.innerHTML = `<div class="ai-bubble" style="color:var(--danger);">Unable to connect to AI engine.</div>`;
    messagesBox.appendChild(errorMsgDiv);
  }
}

async function toggleClipboardInspector() {
  const drawer = document.getElementById('clipboardInspectorDrawer');
  const content = document.getElementById('clipboardContent');

  if (drawer.classList.contains('active')) {
    drawer.classList.remove('active');
    return;
  }

  drawer.classList.add('active');
  content.textContent = 'Fetching Pega pyWorkPage & Data Pages from memory...';

  try {
    const res = await fetch('/api/cases');
    const cases = await res.json();
    const latestCase = cases[0] || {};

    const pyWorkPageDump = {
      "pyWorkPage": {
        "pxObjClass": "Work-CineWave-Booking-Work-TicketBooking",
        "pyID": latestCase.id || "BK-10001",
        "pyStatusWork": latestCase.status || "Pending-AvailabilityCheck",
        "pxStageName": latestCase.stage || "Stage 1: Request Booking",
        "pyCustomer": {
          "pxObjClass": "CineWave-Data-Customer",
          "pyFullName": latestCase.customer ? latestCase.customer.name : "N/A",
          "pyEmail": latestCase.customer ? latestCase.customer.email : "N/A",
          "pyLoyaltyTier": latestCase.customer ? latestCase.customer.loyaltyTier : "Standard"
        },
        "pyShow": {
          "pxObjClass": "CineWave-Data-MovieShow",
          "pyMovieTitle": latestCase.movieTitle || "N/A",
          "pyShowDate": latestCase.showDate || "N/A",
          "pyShowTime": latestCase.showTime || "N/A"
        },
        "pyAssignedSeats": latestCase.assignedSeats || [],
        "pyTotalAmount": latestCase.totalAmount || 0,
        "pySLA": {
          "pxGoalTime": latestCase.slaGoal || "N/A",
          "pxDeadlineTime": latestCase.slaDeadline || "N/A",
          "pyBreached": latestCase.slaBreached || false
        }
      },
      "D_SeatMap": {
        "pxObjClass": "Code-Pega-List",
        "pxResultCount": 32,
        "pyScope": "Thread"
      },
      "pxRequestor": {
        "pxObjClass": "Code-Pega-Requestor",
        "pyUserIdentifier": currentUserSession ? currentUserSession.email : "SystemAdmin@CineWave",
        "pyAccessGroup": currentUserSession ? currentUserSession.role : "CineWave:SysAdmin"
      }
    };

    content.textContent = JSON.stringify(pyWorkPageDump, null, 2);
  } catch (err) {
    content.textContent = 'Error loading Clipboard Inspector memory.';
  }
}

async function loadMetadata() {
  try {
    const res = await fetch('/api/meta');
    metaData = await res.json();
    populateShowDropdown();
  } catch (err) {
    console.error('Failed to load metadata', err);
  }
}

function populateShowDropdown() {
  const select = document.getElementById('showSelect');
  if (!select) return;

  select.innerHTML = '<option value="">-- Choose Theatre, Movie & Showtime --</option>';
  metaData.shows.forEach(show => {
    const theatre = metaData.theatres.find(t => t.id === show.theatreId);
    const opt = document.createElement('option');
    opt.value = show.id;
    opt.textContent = `[${theatre ? theatre.city : 'Cinema'}] ${show.movieTitle} | Screen #${show.screenNumber} | ${show.showDate} ${show.showTime} ($${show.baseTicketPrice.toFixed(2)})`;
    select.appendChild(opt);
  });
}

function updateShowInfo() {
  const showId = document.getElementById('showSelect').value;
  const banner = document.getElementById('selectedShowBanner');

  if (!showId) {
    banner.style.display = 'none';
    return;
  }

  const show = metaData.shows.find(s => s.id === showId);
  const movie = metaData.movies.find(m => m.id === show.movieId);
  const theatre = metaData.theatres.find(t => t.id === show.theatreId);

  banner.style.display = 'block';
  banner.innerHTML = `
    <strong>Selected Show:</strong> ${show.movieTitle} (${movie ? movie.genre : 'Movie'})<br>
    <strong>Location:</strong> ${theatre ? theatre.name : 'CineWave'} (${theatre ? theatre.address : ''})<br>
    <strong>Showtime:</strong> ${show.showDate} at ${show.showTime} | <strong>Base Rate:</strong> $${show.baseTicketPrice.toFixed(2)}
  `;
}

async function handleCustomerSubmit(e) {
  e.preventDefault();

  const payload = {
    customerName: document.getElementById('custName').value,
    email: document.getElementById('custEmail').value,
    phone: document.getElementById('custPhone').value,
    loyaltyTier: document.getElementById('custLoyalty').value,
    showId: document.getElementById('showSelect').value,
    seatCount: document.getElementById('custSeats').value
  };

  try {
    const res = await fetch('/api/cases', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (!res.ok) {
      const err = await res.json();
      alert(`Error creating booking: ${err.error}`);
      return;
    }

    const newCase = await res.json();
    alert(`🎉 Case Instance ${newCase.id} created! Instantiated with status Pending-AvailabilityCheck.`);

    document.getElementById('bookingForm').reset();
    document.getElementById('selectedShowBanner').style.display = 'none';
    loadCustomerCases();
    updateStaffBadge();
  } catch (err) {
    alert('Failed to submit booking request.');
  }
}

async function loadCustomerCases() {
  const container = document.getElementById('customerCaseList');
  if (!container) return;

  try {
    const res = await fetch('/api/cases');
    const cases = await res.json();

    if (cases.length === 0) {
      container.innerHTML = '<p class="empty-msg">No active cases found.</p>';
      return;
    }

    container.innerHTML = cases.map(c => {
      let statusClass = 'status-pending';
      if (c.status === 'Resolved-Completed') statusClass = 'status-completed';
      if (c.status === 'Resolved-Cancelled' || c.status === 'Resolved-Rejected') statusClass = 'status-cancelled';

      const seed = encodeURIComponent(c.customer ? c.customer.name : 'Customer');
      const avatarUrl = `https://api.dicebear.com/7.x/avataaars/svg?seed=${seed}`;

      let actionHtml = '';
      if (c.status === 'Pending-CustomerConfirm') {
        actionHtml = `
          <div style="margin-top: 0.8rem; background: rgba(99,102,241,0.12); padding: 0.8rem; border-radius: 10px; border: 1px solid var(--primary);">
            <p style="font-size: 0.85rem; margin-bottom: 0.5rem; color: #fff;">
              <strong>Assigned Seats:</strong> ${c.assignedSeats.map(s => `${s.row}${s.seat} (${s.type})`).join(', ')}<br>
              <strong>Total Amount:</strong> <span style="color:var(--success); font-weight:700;">$${c.totalAmount.toFixed(2)}</span>
            </p>
            <button class="btn btn-success btn-sm" onclick="customerAcceptCase('${c.id}')"><i class="fa-solid fa-check"></i> Accept & Pay</button>
            <button class="btn btn-danger btn-sm" onclick="customerDeclineCase('${c.id}')"><i class="fa-solid fa-xmark"></i> Decline</button>
          </div>
        `;
      } else if (c.status === 'Pending-Payment') {
        actionHtml = `
          <div style="margin-top: 0.8rem;">
            <button class="btn btn-primary btn-sm" onclick="customerPayCase('${c.id}')">
              <i class="fa-solid fa-credit-card"></i> Pay $${c.totalAmount.toFixed(2)} via Connect-REST
            </button>
          </div>
        `;
      } else if (c.status === 'Pending-Fulfilled' || c.status === 'Resolved-Completed') {
        actionHtml = `
          <div style="margin-top: 0.8rem;">
            <button class="btn btn-secondary btn-sm" onclick="viewETicket('${c.id}')">
              <i class="fa-solid fa-qrcode"></i> View E-Ticket Pass
            </button>
          </div>
        `;
      }

      return `
        <div class="case-card">
          <div class="case-card-header">
            <div class="case-user-profile">
              <img src="${avatarUrl}" class="mini-avatar" alt="User Avatar">
              <div class="case-user-details">
                <h4>${c.customer ? c.customer.name : 'Customer'}</h4>
                <span>${c.customer ? c.customer.loyaltyTier : 'Standard'} Tier | Case ID: <strong>${c.id}</strong></span>
              </div>
            </div>
            <span class="status-badge ${statusClass}">${c.status}</span>
          </div>
          <p style="font-size: 0.9rem; margin-bottom: 0.3rem; color:#fff;"><strong>${c.movieTitle}</strong> | ${c.theatreName}</p>
          <p style="font-size: 0.8rem; color: var(--text-muted);">
            Showtime: ${c.showDate} ${c.showTime} | Requested Seats: ${c.seatCount} | Stage: ${c.stage}
          </p>
          ${actionHtml}
        </div>
      `;
    }).join('');

    updateStaffBadge();
  } catch (err) {
    container.innerHTML = '<p class="empty-msg">Error loading cases.</p>';
  }
}

async function customerAcceptCase(caseId) {
  try {
    const res = await fetch(`/api/cases/${caseId}/customer-confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'ACCEPT' })
    });
    if (res.ok) {
      alert('Booking accepted! Please complete payment.');
      loadCustomerCases();
    }
  } catch (err) {
    alert('Failed to accept confirmation.');
  }
}

async function customerDeclineCase(caseId) {
  try {
    const res = await fetch(`/api/cases/${caseId}/customer-confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'DECLINE' })
    });
    if (res.ok) {
      alert('Booking declined. Temporary seat hold released.');
      loadCustomerCases();
    }
  } catch (err) {
    alert('Failed to decline confirmation.');
  }
}

async function customerPayCase(caseId) {
  try {
    const res = await fetch(`/api/cases/${caseId}/process-payment`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paymentToken: 'TOK-MOCK-9923', paymentMethod: 'Credit Card (Connect-REST)' })
    });
    if (res.ok) {
      await fetch(`/api/cases/${caseId}/generate-ticket`, { method: 'POST' });
      alert('💳 Payment authorized! E-Ticket issued successfully.');
      loadCustomerCases();
      viewETicket(caseId);
    }
  } catch (err) {
    alert('Payment processing failed.');
  }
}

function openDecisionTableModal() {
  const modal = document.getElementById('decisionTableModal');
  if (modal) modal.classList.add('active');
}

function closeDecisionTableModal() {
  const modal = document.getElementById('decisionTableModal');
  if (modal) modal.classList.remove('active');
}

async function runDecisionTableSimulation(e) {
  if (e) e.preventDefault();
  const basePrice = document.getElementById('simBasePrice').value;
  const seatType = document.getElementById('simSeatType').value;
  const isWeekend = document.getElementById('simWeekend').value;
  const loyaltyTier = document.getElementById('simLoyalty').value;

  try {
    const res = await fetch(`/api/decision-table/simulate?basePrice=${basePrice}&seatType=${seatType}&isWeekend=${isWeekend}&loyaltyTier=${loyaltyTier}`);
    const data = await res.json();

    const box = document.getElementById('simResultBox');
    const details = document.getElementById('simResultDetails');

    box.style.display = 'block';
    details.innerHTML = `
      Pega Rule Name: <strong>${data.ruleName}</strong><br>
      Base Ticket Rate: $${parseFloat(data.inputs.basePrice).toFixed(2)}<br>
      Seat Category Multiplier (${seatType}): ${data.calculation.multiplier}x (Surcharge: +$${data.calculation.surcharge.toFixed(2)})<br>
      Loyalty Tier Discount (${loyaltyTier}): ${data.calculation.discountPct}% OFF<br>
      --------------------------------------------------<br>
      <strong style="color:var(--success); font-size:1.1rem;">EVALUATED TICKET COST: $${data.calculation.finalPrice.toFixed(2)}</strong>
    `;
  } catch (err) {
    alert('Decision Table Simulation error.');
  }
}

async function viewETicket(caseId) {
  try {
    const res = await fetch(`/api/cases/${caseId}`);
    const c = await res.json();

    const modal = document.getElementById('eTicketModal');
    const content = document.getElementById('ticketModalContent');

    const ticketNo = c.eTicket ? c.eTicket.ticketNumber : `ETK-${c.id.replace('BK-', '')}-99`;
    const qrText = c.eTicket ? c.eTicket.qrData : `CINEWAVE|${c.id}|${ticketNo}|${c.customer ? c.customer.name : 'Customer'}`;

    content.innerHTML = `
      <div style="background: rgba(15,23,42,0.7); padding:1.2rem; border-radius:10px; border:1px dashed var(--accent-pink); margin-bottom:1.2rem;">
        <div style="display:flex; justify-content:space-between; margin-bottom:0.5rem;">
          <span style="color:var(--text-muted); font-size:0.85rem;">Ticket Pass #:</span>
          <strong style="color:var(--accent-pink); font-size:0.95rem;">${ticketNo}</strong>
        </div>
        <div style="display:flex; justify-content:space-between; margin-bottom:0.5rem;">
          <span style="color:var(--text-muted); font-size:0.85rem;">Customer Profile:</span>
          <strong style="color:#fff;">${c.customer ? c.customer.name : 'N/A'} (${c.customer ? c.customer.loyaltyTier : 'Standard'} Tier)</strong>
        </div>
        <div style="display:flex; justify-content:space-between; margin-bottom:0.5rem;">
          <span style="color:var(--text-muted); font-size:0.85rem;">Movie Title:</span>
          <strong style="color:var(--accent-cyan);">${c.movieTitle}</strong>
        </div>
        <div style="display:flex; justify-content:space-between; margin-bottom:0.5rem;">
          <span style="color:var(--text-muted); font-size:0.85rem;">Theatre Location:</span>
          <strong style="color:#fff;">${c.theatreName}</strong>
        </div>
        <div style="display:flex; justify-content:space-between; margin-bottom:0.5rem;">
          <span style="color:var(--text-muted); font-size:0.85rem;">Showtime:</span>
          <strong style="color:#fff;">${c.showDate} at ${c.showTime}</strong>
        </div>
        <div style="display:flex; justify-content:space-between; margin-bottom:0.5rem;">
          <span style="color:var(--text-muted); font-size:0.85rem;">Assigned Seats:</span>
          <strong style="color:#fff;">${(c.assignedSeats || []).map(s => `${s.row}${s.seat} (${s.type})`).join(', ') || 'N/A'}</strong>
        </div>
        <div style="display:flex; justify-content:space-between;">
          <span style="color:var(--text-muted); font-size:0.85rem;">Total Paid Amount:</span>
          <strong style="color:var(--success); font-size:1.15rem;">$${(c.totalAmount || 0).toFixed(2)}</strong>
        </div>
      </div>
      <div style="text-align:center; background:#fff; padding:1.2rem; border-radius:10px; width:fit-content; margin:0 auto; box-shadow:0 10px 25px rgba(0,0,0,0.5);">
        <div id="qrcodeCanvas" style="display:flex; justify-content:center;"></div>
        <span style="font-family:monospace; font-size:0.8rem; color:#000; display:block; margin-top:0.6rem; font-weight:bold;">${ticketNo}</span>
      </div>
    `;

    modal.classList.add('active');

    setTimeout(() => {
      const qrElem = document.getElementById('qrcodeCanvas');
      if (qrElem && window.QRCode) {
        qrElem.innerHTML = '';
        new QRCode(qrElem, {
          text: qrText,
          width: 130,
          height: 130
        });
      }
    }, 120);
  } catch (err) {
    alert('Unable to load E-Ticket.');
  }
}

function closeETicketModal() {
  document.getElementById('eTicketModal').classList.remove('active');
}

async function updateStaffBadge() {
  try {
    const res = await fetch('/api/cases');
    const cases = await res.json();
    const pendingStaff = cases.filter(c => c.status === 'Pending-AvailabilityCheck').length;
    const badge = document.getElementById('staffQueueBadge');
    if (badge) badge.textContent = pendingStaff;
  } catch (err) {}
}
