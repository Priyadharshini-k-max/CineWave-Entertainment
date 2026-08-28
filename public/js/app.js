// Customer Portal & Global Application Logic

let metaData = { theatres: [], movies: [], shows: [] };
let activePersona = 'customer';

document.addEventListener('DOMContentLoaded', () => {
  loadMetadata();
  loadCustomerCases();
});

function switchPersona(persona) {
  activePersona = persona;
  document.querySelectorAll('.persona-section').forEach(sec => sec.classList.remove('active'));
  document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));

  const targetSec = document.getElementById(`persona-${persona}`);
  if (targetSec) targetSec.classList.add('active');

  // Highlight tab
  const btnMap = { customer: 0, staff: 1, manager: 2, system: 3 };
  const tabs = document.querySelectorAll('.tab-btn');
  if (tabs[btnMap[persona]]) tabs[btnMap[persona]].classList.add('active');

  if (persona === 'customer') loadCustomerCases();
  if (persona === 'staff') loadStaffQueue();
  if (persona === 'manager') loadManagerDashboard();
  if (persona === 'system') loadAllLogs();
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
    opt.textContent = `[${theatre ? theatre.city : 'Cinema'}] ${show.movieTitle} | Screen #${show.screenNumber} | ${show.showDate} ${show.showTime} ($${show.baseTicketPrice})`;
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
    alert(`🎉 Booking Case ${newCase.id} created successfully! Routed to Theatre Staff for availability check & seat assignment.`);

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

      let actionHtml = '';
      if (c.status === 'Pending-CustomerConfirm') {
        actionHtml = `
          <div style="margin-top: 0.8rem; background: rgba(99,102,241,0.15); padding: 0.8rem; border-radius: 8px; border: 1px solid var(--primary);">
            <p style="font-size: 0.85rem; margin-bottom: 0.5rem;">
              <strong>Staff Assigned Seats:</strong> ${c.assignedSeats.map(s => `${s.row}${s.seat} (${s.type})`).join(', ')}<br>
              <strong>Total Amount:</strong> $${c.totalAmount.toFixed(2)}
            </p>
            <button class="btn btn-success btn-sm" onclick="customerAcceptCase('${c.id}')"><i class="fa-solid fa-check"></i> Confirm & Proceed to Pay</button>
            <button class="btn btn-danger btn-sm" onclick="customerDeclineCase('${c.id}')"><i class="fa-solid fa-xmark"></i> Decline</button>
          </div>
        `;
      } else if (c.status === 'Pending-Payment') {
        actionHtml = `
          <div style="margin-top: 0.8rem;">
            <button class="btn btn-primary btn-sm" onclick="customerPayCase('${c.id}')">
              <i class="fa-solid fa-credit-card"></i> Pay $${c.totalAmount.toFixed(2)} via Payment Gateway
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
          <div class="case-header">
            <span class="case-id"><i class="fa-solid fa-folder"></i> ${c.id}</span>
            <span class="status-badge ${statusClass}">${c.status}</span>
          </div>
          <p style="font-size: 0.9rem; margin-bottom: 0.3rem;"><strong>${c.movieTitle}</strong> | ${c.theatreName}</p>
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
      alert('Booking declined. Temporary seat lock released.');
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
      // Auto trigger ticket generation
      await fetch(`/api/cases/${caseId}/generate-ticket`, { method: 'POST' });
      alert('💳 Payment authorized successfully! E-Ticket issued.');
      loadCustomerCases();
      viewETicket(caseId);
    }
  } catch (err) {
    alert('Payment processing failed.');
  }
}

async function viewETicket(caseId) {
  try {
    const res = await fetch(`/api/cases/${caseId}`);
    const c = await res.json();

    const modal = document.getElementById('eTicketModal');
    const content = document.getElementById('ticketModalContent');

    content.innerHTML = `
      <div class="ticket-row"><span>Ticket No:</span> <strong>${c.eTicket ? c.eTicket.ticketNumber : 'ETK-1002'}</strong></div>
      <div class="ticket-row"><span>Customer:</span> <strong>${c.customer.name}</strong></div>
      <div class="ticket-row"><span>Movie:</span> <strong>${c.movieTitle}</strong></div>
      <div class="ticket-row"><span>Theatre:</span> <strong>${c.theatreName}</strong></div>
      <div class="ticket-row"><span>Show Date & Time:</span> <strong>${c.showDate} at ${c.showTime}</strong></div>
      <div class="ticket-row"><span>Assigned Seats:</span> <strong>${c.assignedSeats.map(s=>s.row+s.seat).join(', ')}</strong></div>
      <div class="ticket-row"><span>Total Paid:</span> <strong>$${c.totalAmount.toFixed(2)}</strong></div>
      <div class="qr-code-box">
        <div class="qr-placeholder">
          [ QR CODE ENCODED PAYLOAD ]<br>
          ${c.eTicket ? c.eTicket.qrData : `CINEWAVE|${c.id}`}
        </div>
      </div>
    `;

    modal.classList.add('active');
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
