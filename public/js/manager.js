let occupancyChart = null;
let statusChart = null;

async function loadManagerDashboard() {
  await loadKPISummary();
  await loadOccupancyReport();
  await loadSLAReport();
  await renderAnalyticsCharts();
}

async function renderAnalyticsCharts() {
  try {
    const resOcc = await fetch('/api/reports/occupancy');
    const occData = await resOcc.json();

    const resCases = await fetch('/api/cases');
    const cases = await resCases.json();

    // 1. Occupancy Bar Chart
    const occCanvas = document.getElementById('occupancyChartCanvas');
    if (occCanvas && window.Chart) {
      if (occupancyChart) occupancyChart.destroy();
      const labels = occData.map(d => d.movieTitle);
      const occupancyPcts = occData.map(d => d.occupancyPct);

      occupancyChart = new Chart(occCanvas, {
        type: 'bar',
        data: {
          labels: labels,
          datasets: [{
            label: 'Show Occupancy %',
            data: occupancyPcts,
            backgroundColor: ['rgba(99, 102, 241, 0.8)', 'rgba(236, 72, 153, 0.8)', 'rgba(16, 185, 129, 0.8)', 'rgba(245, 158, 11, 0.8)'],
            borderRadius: 6
          }]
        },
        options: {
          responsive: true,
          plugins: { legend: { labels: { color: '#f8fafc' } } },
          scales: {
            y: { beginAtZero: true, max: 100, ticks: { color: '#94a3b8' } },
            x: { ticks: { color: '#94a3b8' } }
          }
        }
      });
    }

    // 2. Status Doughnut Chart
    const statusCanvas = document.getElementById('statusChartCanvas');
    if (statusCanvas && window.Chart) {
      if (statusChart) statusChart.destroy();

      const counts = {
        'Resolved-Completed': 0,
        'Pending-AvailabilityCheck': 0,
        'Pending-CustomerConfirm': 0,
        'Pending-Payment': 0,
        'Resolved-Cancelled': 0
      };

      cases.forEach(c => {
        counts[c.status] = (counts[c.status] || 0) + 1;
      });

      statusChart = new Chart(statusCanvas, {
        type: 'doughnut',
        data: {
          labels: Object.keys(counts),
          datasets: [{
            data: Object.values(counts),
            backgroundColor: ['#10b981', '#3b82f6', '#f59e0b', '#8b5cf6', '#ef4444']
          }]
        },
        options: {
          responsive: true,
          plugins: { legend: { position: 'right', labels: { color: '#f8fafc' } } }
        }
      });
    }
  } catch (err) {
    console.error('Failed to render analytics charts', err);
  }
}

async function loadKPISummary() {
  try {
    const res = await fetch('/api/reports/summary');
    const data = await res.json();

    // 1. Total Revenue / Cost Collected
    const revElem = document.getElementById('kpiRevenue');
    if (revElem) revElem.textContent = `$${data.totalRevenue.toFixed(2)}`;

    // 2. Total People / Seats Booked
    const seatsElem = document.getElementById('kpiBookedSeats');
    const custElem = document.getElementById('kpiBookedCustomers');
    if (seatsElem) seatsElem.textContent = `${data.bookedSeatsCount || 0} Seats Booked`;
    if (custElem) custElem.textContent = `${data.bookedCustomersCount || 0} Booked Customers`;

    // 3. Applied Customer Requests
    const appliedElem = document.getElementById('kpiAppliedRequests');
    if (appliedElem) appliedElem.textContent = `${data.appliedRequestsCount || 0} Applied Requests`;

    // 4. Case Volume & SLA Breaches
    const totalElem = document.getElementById('kpiTotal');
    const slaElem = document.getElementById('kpiSLA');
    if (totalElem) totalElem.textContent = data.totalCases;
    if (slaElem) slaElem.textContent = data.slaBreaches;

  } catch (err) {
    console.error('Failed to load KPI summary', err);
  }
}

async function loadOccupancyReport() {
  const container = document.getElementById('occupancyReportTable');
  if (!container) return;

  try {
    const res = await fetch('/api/reports/occupancy');
    const data = await res.json();

    let html = `
      <table>
        <thead>
          <tr>
            <th>Showtime / Movie Title</th>
            <th>Screen Capacity</th>
            <th>Booked Seats</th>
            <th>Occupancy Rate</th>
            <th>Total Ticket Cost Collected</th>
          </tr>
        </thead>
        <tbody>
    `;

    data.forEach(row => {
      let badgeClass = 'status-pending';
      if (row.occupancyPct >= 75) badgeClass = 'status-completed';
      if (row.occupancyPct < 25) badgeClass = 'status-cancelled';

      html += `
        <tr>
          <td>
            <strong style="color:#fff;">${row.movieTitle}</strong><br>
            <span style="font-size:0.75rem; color:var(--text-muted);">${row.showTime}</span>
          </td>
          <td>${row.totalCapacity} Seats</td>
          <td><strong style="color:var(--accent-cyan);">${row.bookedSeats} Seats</strong></td>
          <td><span class="status-badge ${badgeClass}">${row.occupancyPct}%</span></td>
          <td><strong style="color:var(--success);">$${(row.totalCostCollected || 0).toFixed(2)}</strong></td>
        </tr>
      `;
    });

    html += '</tbody></table>';
    container.innerHTML = html;
  } catch (err) {
    container.innerHTML = '<p class="empty-msg">Error loading report.</p>';
  }
}

async function loadSLAReport() {
  const container = document.getElementById('slaReportTable');
  if (!container) return;

  try {
    const res = await fetch('/api/reports/sla-compliance');
    const data = await res.json();

    let html = `
      <table>
        <thead>
          <tr>
            <th>Case ID</th>
            <th>Customer Profile</th>
            <th>Stage & Status</th>
            <th>SLA Compliance</th>
          </tr>
        </thead>
        <tbody>
    `;

    data.forEach(row => {
      const seed = encodeURIComponent(row.customerName || 'Cust');
      const avatarUrl = `https://api.dicebear.com/7.x/avataaars/svg?seed=${seed}`;
      let slaTag = '<span class="status-badge status-completed">ON TIME</span>';
      if (row.breached) {
        slaTag = '<span class="status-badge status-cancelled">BREACHED</span>';
      }

      html += `
        <tr>
          <td><strong style="color:var(--accent-pink);">${row.caseId}</strong></td>
          <td>
            <div style="display:flex; align-items:center; gap:0.6rem;">
              <img src="${avatarUrl}" class="mini-avatar" style="width:28px; height:28px;" alt="Avatar">
              <span>${row.customerName}</span>
            </div>
          </td>
          <td>
            <span style="color:#fff; font-weight:600;">${row.stage}</span><br>
            <span style="font-size:0.75rem; color:var(--text-muted);">${row.status}</span>
          </td>
          <td>${slaTag}</td>
        </tr>
      `;
    });

    html += '</tbody></table>';
    container.innerHTML = html;
  } catch (err) {
    container.innerHTML = '<p class="empty-msg">Error loading SLA report.</p>';
  }
}

async function loadAllLogs() {
  const consoleElem = document.getElementById('systemLogConsole');
  if (!consoleElem) return;

  try {
    const res = await fetch('/api/cases');
    const cases = await res.json();

    let allLogs = [];
    cases.forEach(c => {
      (c.logs || []).forEach(l => {
        allLogs.push({
          caseId: c.id,
          ...l
        });
      });
    });

    allLogs.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

    if (allLogs.length === 0) {
      consoleElem.innerHTML = '<p style="color:var(--text-muted);">No system event logs recorded.</p>';
      return;
    }

    consoleElem.innerHTML = allLogs.map(l => `
      <div class="log-entry">
        <span class="log-time">[${new Date(l.timestamp).toLocaleTimeString()}]</span>
        <strong style="color:var(--accent-pink);">Case ${l.caseId}:</strong>
        <span class="log-stage">[${l.stage}]</span>
        <span style="color:#e2e8f0;">${l.message}</span>
      </div>
    `).join('');
  } catch (err) {
    consoleElem.innerHTML = '<p style="color:var(--danger);">Error fetching system logs.</p>';
  }
}
