// Manager Workspace & System Log Console JavaScript

async function loadManagerDashboard() {
  await loadKPISummary();
  await loadOccupancyReport();
  await loadSLAReport();
}

async function loadKPISummary() {
  try {
    const res = await fetch('/api/reports/summary');
    const data = await res.json();

    document.getElementById('kpiTotal').textContent = data.totalCases;
    document.getElementById('kpiCompleted').textContent = data.completed;
    document.getElementById('kpiRevenue').textContent = `$${data.totalRevenue.toFixed(2)}`;
    document.getElementById('kpiSLA').textContent = data.slaBreaches;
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
            <th>Showtime / Movie</th>
            <th>Capacity</th>
            <th>Booked Seats</th>
            <th>Occupancy Rate</th>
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
            <strong>${row.movieTitle}</strong><br>
            <span style="font-size:0.75rem; color:var(--text-muted);">${row.showTime}</span>
          </td>
          <td>${row.totalCapacity} Seats</td>
          <td>${row.bookedSeats} Seats</td>
          <td><span class="status-badge ${badgeClass}">${row.occupancyPct}%</span></td>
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
            <th>Customer</th>
            <th>Current Stage & Status</th>
            <th>SLA Status</th>
          </tr>
        </thead>
        <tbody>
    `;

    data.forEach(row => {
      let slaTag = '<span class="status-badge status-completed">ON TIME</span>';
      if (row.breached) {
        slaTag = '<span class="status-badge status-cancelled">BREACHED</span>';
      }

      html += `
        <tr>
          <td><strong style="color:var(--accent);">${row.caseId}</strong></td>
          <td>${row.customerName}</td>
          <td>
            ${row.stage}<br>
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
        <strong style="color:var(--accent);">Case ${l.caseId}:</strong>
        <span class="log-stage">[${l.stage}]</span>
        <span>${l.message}</span>
      </div>
    `).join('');
  } catch (err) {
    consoleElem.innerHTML = '<p style="color:var(--danger);">Error fetching system logs.</p>';
  }
}
