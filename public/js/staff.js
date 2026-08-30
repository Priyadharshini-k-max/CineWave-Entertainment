// Theatre Staff / Operator Portal JavaScript

let activeStaffCase = null;
let currentSeatMap = null;
let selectedSeats = [];

async function loadStaffQueue() {
  const queueContainer = document.getElementById('staffWorkQueue');
  if (!queueContainer) return;

  try {
    const res = await fetch('/api/cases');
    const cases = await res.json();
    const pendingCases = cases.filter(c => c.status === 'Pending-AvailabilityCheck');

    // Update Worker Dashboard Applied Counters
    let totalRequestedSeats = 0;
    pendingCases.forEach(c => { totalRequestedSeats += (c.seatCount || 0); });

    const appliedCountElem = document.getElementById('workerAppliedCount');
    const appliedSeatsElem = document.getElementById('workerAppliedSeats');
    if (appliedCountElem) appliedCountElem.textContent = pendingCases.length;
    if (appliedSeatsElem) appliedSeatsElem.textContent = `${totalRequestedSeats} Total Seats Requested`;

    if (pendingCases.length === 0) {
      queueContainer.innerHTML = '<p class="empty-msg">No pending customer requests in work queue.</p>';
      return;
    }

    queueContainer.innerHTML = pendingCases.map(c => {
      const seed = encodeURIComponent(c.customer ? c.customer.name : 'Cust');
      const avatarUrl = `https://api.dicebear.com/7.x/avataaars/svg?seed=${seed}`;

      return `
        <div class="queue-item ${activeStaffCase && activeStaffCase.id === c.id ? 'selected' : ''}" onclick="selectStaffCase('${c.id}')">
          <img src="${avatarUrl}" class="mini-avatar" alt="Avatar">
          <div style="flex:1;">
            <div style="display:flex; justify-between; align-items:center;">
              <strong style="color: var(--accent-pink);">${c.id}</strong>
              ${c.slaBreached ? '<span class="badge" style="background:var(--danger)">SLA Breached</span>' : ''}
            </div>
            <p style="font-size:0.88rem; font-weight:700; color:#fff; margin:0.1rem 0;">${c.movieTitle}</p>
            <p style="font-size:0.75rem; color:var(--text-muted);">
              Customer: <strong>${c.customer.name}</strong> (${c.customer.loyaltyTier})<br>
              Seats Requested: <strong style="color:var(--accent-cyan);">${c.seatCount} Seats</strong>
            </p>
            <div style="margin-top:0.4rem;">
              <button class="btn btn-primary btn-sm" style="font-size:0.75rem; padding:0.25rem 0.6rem;">
                <i class="fa-solid fa-square-check"></i> Accept Application
              </button>
            </div>
          </div>
        </div>
      `;
    }).join('');
  } catch (err) {
    queueContainer.innerHTML = '<p class="empty-msg">Error loading work queue.</p>';
  }
}

async function selectStaffCase(caseId) {
  try {
    const res = await fetch(`/api/cases/${caseId}`);
    activeStaffCase = await res.json();
    selectedSeats = [];

    const seed = encodeURIComponent(activeStaffCase.customer.name);
    const avatarUrl = `https://api.dicebear.com/7.x/avataaars/svg?seed=${seed}`;

    document.getElementById('staffActiveCaseHeader').innerHTML = `
      <div style="display:flex; align-items:center; gap:1rem;">
        <img src="${avatarUrl}" class="mini-avatar" style="width:48px; height:48px;" alt="User">
        <div>
          <h3 style="margin-bottom:0.2rem;">Case ${activeStaffCase.id}: ${activeStaffCase.movieTitle} (${activeStaffCase.theatreName})</h3>
          <p style="color: var(--text-muted); font-size: 0.88rem;">
            Customer Request: <strong style="color:#fff;">${activeStaffCase.customer.name}</strong> (${activeStaffCase.customer.loyaltyTier} Loyalty Tier) |
            Seats Requested: <strong style="color:var(--accent-cyan);">${activeStaffCase.seatCount} Seats</strong>
          </p>
        </div>
      </div>
    `;

    document.getElementById('seatMapContainer').style.display = 'block';
    await renderSeatMap(activeStaffCase.showId);
  } catch (err) {
    alert('Failed to load case seat map.');
  }
}

async function renderSeatMap(showId) {
  try {
    const res = await fetch(`/api/cases/shows/${showId}/seat-map`);
    currentSeatMap = await res.json();

    const grid = document.getElementById('seatGrid');
    grid.innerHTML = '';

    currentSeatMap.matrix.forEach(rowInfo => {
      const rowDiv = document.createElement('div');
      rowDiv.className = 'seat-row';

      const label = document.createElement('span');
      label.className = 'row-label';
      label.textContent = rowInfo.rowLabel;
      rowDiv.appendChild(label);

      rowInfo.seats.forEach(st => {
        const btn = document.createElement('button');
        btn.className = `seat-btn ${st.type.toLowerCase()}`;
        if (st.status === 'Reserved' || st.status === 'Booked') {
          btn.classList.add('reserved');
          btn.disabled = true;
        }

        btn.textContent = `${st.row}${st.seat}`;
        btn.onclick = () => toggleSeatSelection(st, btn);
        rowDiv.appendChild(btn);
      });

      grid.appendChild(rowDiv);
    });

    updateSeatSelectionSummary();
  } catch (err) {
    console.error('Error rendering seat map', err);
  }
}

function toggleSeatSelection(seat, btn) {
  const existingIdx = selectedSeats.findIndex(s => s.row === seat.row && s.seat === seat.seat);

  if (existingIdx >= 0) {
    selectedSeats.splice(existingIdx, 1);
    btn.classList.remove('selected');
  } else {
    if (selectedSeats.length >= activeStaffCase.seatCount) {
      alert(`Case requested exactly ${activeStaffCase.seatCount} seats. Unselect a seat first.`);
      return;
    }
    selectedSeats.push(seat);
    btn.classList.add('selected');
  }

  updateSeatSelectionSummary();
}

function updateSeatSelectionSummary() {
  const text = document.getElementById('selectedSeatsText');
  const price = document.getElementById('calculatedPriceText');

  if (selectedSeats.length === 0) {
    text.textContent = 'None';
    price.textContent = '$0.00';
    return;
  }

  text.textContent = selectedSeats.map(s => `${s.row}${s.seat} (${s.type})`).join(', ');

  let total = 0;
  selectedSeats.forEach(s => {
    let multiplier = 1.0;
    let surcharge = 0;
    let discount = 0;
    if (s.type === 'VIP') { multiplier = 1.5; surcharge = 5; }
    if (s.type === 'Recliner') { multiplier = 1.3; surcharge = 3; }
    if (activeStaffCase.customer.loyaltyTier === 'VIP' || activeStaffCase.customer.loyaltyTier === 'Gold') {
      discount = 0.10;
    }
    let calc = (currentSeatMap.baseTicketPrice * multiplier) + surcharge;
    if (discount > 0) calc = calc * (1 - discount);
    total += calc;
  });

  price.textContent = `$${total.toFixed(2)}`;
}

async function assignSelectedSeats() {
  if (!activeStaffCase) return;
  if (selectedSeats.length !== activeStaffCase.seatCount) {
    alert(`Please select exactly ${activeStaffCase.seatCount} seats before accepting application.`);
    return;
  }

  try {
    const res = await fetch(`/api/cases/${activeStaffCase.id}/assign-seats`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ seats: selectedSeats })
    });

    if (!res.ok) {
      const err = await res.json();
      alert(`Error accepting application: ${err.error}`);
      return;
    }

    const updated = await res.json();
    alert(`✅ Application ${activeStaffCase.id} accepted! Seats ${selectedSeats.map(s=>s.row+s.seat).join(', ')} assigned. Advanced to Customer Confirmation Stage.`);

    activeStaffCase = null;
    selectedSeats = [];
    document.getElementById('seatMapContainer').style.display = 'none';
    document.getElementById('staffActiveCaseHeader').innerHTML = '<h3>Select an Applied Customer Case to Accept Application & Assign Seats</h3>';

    loadStaffQueue();
    updateStaffBadge();
  } catch (err) {
    alert('Failed to accept application.');
  }
}

async function rejectCurrentCase() {
  if (!activeStaffCase) return;

  const reason = prompt('Enter rejection reason (e.g. Show Sold Out / Screen Maintenance):');
  if (!reason) return;

  try {
    const res = await fetch(`/api/cases/${activeStaffCase.id}/reject`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason })
    });

    if (res.ok) {
      alert(`Application ${activeStaffCase.id} rejected.`);
      activeStaffCase = null;
      selectedSeats = [];
      document.getElementById('seatMapContainer').style.display = 'none';
      loadStaffQueue();
      updateStaffBadge();
    }
  } catch (err) {
    alert('Failed to reject application.');
  }
}
