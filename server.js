const http = require('http');
const fs = require('fs');
const path = require('path');
const url = require('url');

const PORT = process.env.PORT || 3000;

// Load Seed Data
const seedPath = path.join(__dirname, 'data', 'seed.json');
const seedData = JSON.parse(fs.readFileSync(seedPath, 'utf8'));

const store = {
  theatres: seedData.theatres,
  movies: seedData.movies,
  shows: seedData.shows,
  seatTemplates: seedData.seatTemplates,
  cases: seedData.initialBookings,
  caseCounter: 2
};

// Dynamic Ticket Price Calculator
function calculatePricing(basePrice, seatType, isWeekend, loyaltyTier) {
  let multiplier = 1.0;
  let surcharge = 0;
  let discountPct = 0;

  if (seatType === 'VIP') { multiplier = 1.5; surcharge = 5.0; }
  else if (seatType === 'Recliner') { multiplier = 1.3; surcharge = 3.0; }
  else if (seatType === 'Standard') { multiplier = isWeekend ? 1.1 : 1.0; }

  if (loyaltyTier === 'VIP' || loyaltyTier === 'Gold') {
    discountPct = isWeekend ? 0.10 : 0.15;
  }

  let calculated = (basePrice * multiplier) + surcharge;
  if (discountPct > 0) calculated = calculated * (1 - discountPct);

  return parseFloat(calculated.toFixed(2));
}

const mimeTypes = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon'
};

const server = http.createServer((req, res) => {
  const parsedUrl = url.parse(req.url, true);
  const pathname = parsedUrl.pathname;
  const method = req.method;

  const sendJSON = (statusCode, data) => {
    res.writeHead(statusCode, {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    });
    res.end(JSON.stringify(data));
  };

  if (method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    });
    return res.end();
  }

  // --- API ENDPOINTS ---

  // GET /api/meta
  if (method === 'GET' && pathname === '/api/meta') {
    return sendJSON(200, {
      theatres: store.theatres,
      movies: store.movies,
      shows: store.shows
    });
  }

  // GET /api/decision-table/simulate
  if (method === 'GET' && pathname === '/api/decision-table/simulate') {
    const query = parsedUrl.query;
    const basePrice = parseFloat(query.basePrice || 16.00);
    const seatType = query.seatType || 'Standard';
    const isWeekend = query.isWeekend === 'true';
    const loyaltyTier = query.loyaltyTier || 'Standard';

    const calculatedPrice = calculatePricing(basePrice, seatType, isWeekend, loyaltyTier);
    let multiplier = seatType === 'VIP' ? 1.5 : (seatType === 'Recliner' ? 1.3 : (isWeekend ? 1.1 : 1.0));
    let surcharge = seatType === 'VIP' ? 5.0 : (seatType === 'Recliner' ? 3.0 : 0);
    let discountPct = (loyaltyTier === 'VIP' || loyaltyTier === 'Gold') ? (isWeekend ? 0.10 : 0.15) : 0;

    return sendJSON(200, {
      inputs: { basePrice, seatType, isWeekend, loyaltyTier },
      calculation: {
        multiplier,
        surcharge,
        discountPct: discountPct * 100,
        finalPrice: calculatedPrice
      },
      ruleName: 'CalculateTicketPricing (Rule-Declare-DecisionTable)',
      ruleClass: 'CineWave-Data-BookingRecord'
    });
  }

  // GET /api/cases
  if (method === 'GET' && pathname === '/api/cases') {
    return sendJSON(200, store.cases);
  }

  // GET /api/cases/:id
  if (method === 'GET' && pathname.startsWith('/api/cases/BK-')) {
    const parts = pathname.split('/');
    const caseId = parts[3];
    const booking = store.cases.find(c => c.id === caseId);
    if (!booking) return sendJSON(404, { error: 'Case not found' });
    return sendJSON(200, booking);
  }

  // GET /api/cases/shows/:showId/seat-map
  if (method === 'GET' && pathname.startsWith('/api/cases/shows/') && pathname.endsWith('/seat-map')) {
    const parts = pathname.split('/');
    const showId = parts[4];
    const show = store.shows.find(s => s.id === showId);
    if (!show) return sendJSON(404, { error: 'Show not found' });

    const rows = store.seatTemplates.rows;
    const seatsPerRow = store.seatTemplates.seatsPerRow;

    const lockedSeatsMap = {};
    store.cases.forEach(c => {
      if (c.showId === showId && c.status !== 'Resolved-Cancelled' && c.status !== 'Resolved-Rejected') {
        (c.assignedSeats || []).forEach(st => {
          lockedSeatsMap[`${st.row}-${st.seat}`] = {
            status: c.status === 'Resolved-Completed' ? 'Booked' : 'Reserved',
            caseId: c.id,
            seatType: st.type
          };
        });
      }
    });

    const seatMatrix = [];
    rows.forEach(r => {
      const type = store.seatTemplates.rowTypes[r] || 'Standard';
      const rowSeats = [];
      for (let s = 1; s <= seatsPerRow; s++) {
        const key = `${r}-${s}`;
        const existing = lockedSeatsMap[key];
        let price = calculatePricing(show.baseTicketPrice, type, show.isWeekend, 'Standard');
        rowSeats.push({
          row: r,
          seat: s,
          type: type,
          price: price,
          status: existing ? existing.status : 'Available',
          caseId: existing ? existing.caseId : null
        });
      }
      seatMatrix.push({ rowLabel: r, type: type, seats: rowSeats });
    });

    return sendJSON(200, {
      showId: showId,
      movieTitle: show.movieTitle,
      showTime: `${show.showDate} ${show.showTime}`,
      baseTicketPrice: show.baseTicketPrice,
      matrix: seatMatrix
    });
  }

  // POST Endpoints
  if (method === 'POST') {
    let bodyStr = '';
    req.on('data', chunk => { bodyStr += chunk; });
    req.on('end', () => {
      let body = {};
      try { if (bodyStr) body = JSON.parse(bodyStr); } catch (e) {}

      // 🤖 POST /api/ai/query
      if (pathname === '/api/ai/query') {
        const query = (body.query || '').toLowerCase().trim();
        let reply = '';

        if (query.includes('movie') || query.includes('show') || query.includes('playing') || query.includes('time')) {
          reply = `🎬 **Currently Available Movies & Showtimes:**\n\n` +
            store.shows.map(s => `• **${s.movieTitle}**\n  📍 ${store.theatres.find(t=>t.id===s.theatreId)?.name || 'CineWave'}\n  📅 ${s.showDate} at ${s.showTime} | Base Price: $${s.baseTicketPrice.toFixed(2)}`).join('\n\n');
        }
        else if (query.includes('bk-') || query.includes('booking') || query.includes('status') || query.includes('my ticket')) {
          const matchCase = store.cases.find(c => query.includes(c.id.toLowerCase()));
          if (matchCase) {
            reply = `📋 **Case Status for ${matchCase.id}:**\n\n` +
              `• **Customer:** ${matchCase.customer.name} (${matchCase.customer.loyaltyTier} Tier)\n` +
              `• **Movie:** ${matchCase.movieTitle}\n` +
              `• **Current Stage:** ${matchCase.stage}\n` +
              `• **Case Status:** ${matchCase.status}\n` +
              `• **Assigned Seats:** ${matchCase.assignedSeats.length ? matchCase.assignedSeats.map(s=>s.row+s.seat).join(', ') : 'Pending Staff Selection'}\n` +
              `• **Total Amount:** $${matchCase.totalAmount.toFixed(2)}`;
          } else {
            reply = `📋 **Active Case Summary:**\nThere are currently **${store.cases.length} active case instances** in the Pega engine.\n\n` +
              store.cases.map(c => `• **${c.id}:** ${c.movieTitle} (${c.customer.name}) - Status: *${c.status}*`).join('\n');
          }
        }
        else if (query.includes('price') || query.includes('cost') || query.includes('pricing') || query.includes('vip') || query.includes('discount')) {
          reply = `💰 **Pega Dynamic Pricing Rule Engine (` + `CalculateTicketPricing` + `):**\n\n` +
            `• **Standard Seat:** Base Rate ($16.00) (+10% on Weekends)\n` +
            `• **Recliner Seat:** Base Rate × 1.3 + $3.00 surcharge ($23.80)\n` +
            `• **VIP Seat:** Base Rate × 1.5 + $5.00 surcharge ($27.50)\n\n` +
            `🎁 **Loyalty Tier Discounts:**\n` +
            `• **Gold / VIP Members:** 10% Discount on Weekends, 15% Discount on Weekdays!`;
        }
        else if (query.includes('sla') || query.includes('breach') || query.includes('deadline') || query.includes('goal')) {
          const breached = store.cases.filter(c => c.slaBreached);
          reply = `⏰ **Pega Service Level Agreement (SLA) Monitor:**\n\n` +
            `• **Availability Check SLA:** Goal = 15 Mins, Deadline = 1 Hour (Urgency +30 Escalation)\n` +
            `• **Customer Confirm SLA:** Goal = 30 Mins, Deadline = 2 Hours (Auto-Cancel)\n\n` +
            `📊 **Current SLA Status:** ${breached.length} Breaches detected across active cases.`;
        }
        else if (query.includes('pega') || query.includes('story') || query.includes('architecture') || query.includes('us-')) {
          reply = `⚙️ **Pega Enterprise Architecture & Capstone Matrix:**\n\n` +
            `• **Case Type Class:** \`Work-CineWave-Booking-Work-TicketBooking\`\n` +
            `• **5-Stage Lifecycle:** Request Booking ➔ Availability Check ➔ Customer Confirm ➔ Processing ➔ Resolution\n` +
            `• **User Stories:** US-001 (Request), US-002 (Availability), US-003 (Pricing), US-004 (Confirm), US-005 (Payment), US-006 (E-Ticket PDF)`;
        }
        else {
          reply = `🤖 **CineWave Pega AI Assistant:**\nI can help you with:\n` +
            `1. Movie schedules & showtimes ("What movies are playing?")\n` +
            `2. Booking case status ("Check status for BK-10001")\n` +
            `3. Seat pricing & discounts ("How much is a VIP seat?")\n` +
            `4. SLA compliance & breaches ("Show SLA status")\n` +
            `5. Pega Capstone Architecture & User Stories ("Explain Pega lifecycle")`;
        }

        return sendJSON(200, { query: body.query, reply: reply });
      }

      // POST /api/cases (Stage 1 Create)
      if (pathname === '/api/cases') {
        const { customerName, email, phone, loyaltyTier, showId, seatCount } = body;
        if (!customerName || !email || !phone || !showId || !seatCount) {
          return sendJSON(400, { error: 'Missing required parameters' });
        }

        const show = store.shows.find(s => s.id === showId);
        if (!show) return sendJSON(404, { error: 'Showtime not found' });

        const theatre = store.theatres.find(t => t.id === show.theatreId);
        store.caseCounter++;
        const newCaseId = `BK-${10000 + store.caseCounter}`;
        const now = new Date();

        const newBooking = {
          id: newCaseId,
          customer: {
            id: `CUST-${Math.floor(100 + Math.random() * 900)}`,
            name: customerName,
            email: email,
            phone: phone,
            loyaltyTier: loyaltyTier || 'Standard'
          },
          showId: show.id,
          theatreId: show.theatreId,
          theatreName: theatre ? theatre.name : 'CineWave Cinema',
          movieId: show.movieId,
          movieTitle: show.movieTitle,
          showDate: show.showDate,
          showTime: show.showTime,
          isWeekend: show.isWeekend,
          basePrice: show.baseTicketPrice,
          seatCount: parseInt(seatCount),
          assignedSeats: [],
          totalAmount: 0,
          stage: 'Stage 2: Availability Check',
          status: 'Pending-AvailabilityCheck',
          createdAt: now.toISOString(),
          slaGoal: new Date(now.getTime() + 15 * 60 * 1000).toISOString(),
          slaDeadline: new Date(now.getTime() + 60 * 60 * 1000).toISOString(),
          slaBreached: false,
          logs: [
            {
              timestamp: now.toISOString(),
              stage: 'Stage 1: Request Booking',
              message: `Booking request created for ${seatCount} seats for movie "${show.movieTitle}" at ${theatre ? theatre.name : 'CineWave'}.`
            },
            {
              timestamp: now.toISOString(),
              stage: 'Stage 2: Availability Check',
              message: 'Routed to Theatre Staff Work Queue for seat allocation.'
            }
          ]
        };

        store.cases.unshift(newBooking);
        return sendJSON(201, newBooking);
      }

      // POST /api/cases/:id/assign-seats (Stage 2)
      if (pathname.includes('/assign-seats')) {
        const caseId = pathname.split('/')[3];
        const booking = store.cases.find(c => c.id === caseId);
        if (!booking) return sendJSON(404, { error: 'Case not found' });

        const { seats } = body;
        if (!seats || seats.length !== booking.seatCount) {
          return sendJSON(400, { error: `Select exactly ${booking.seatCount} seats.` });
        }

        let total = 0;
        const assigned = seats.map(s => {
          const price = calculatePricing(booking.basePrice, s.type, booking.isWeekend, booking.customer.loyaltyTier);
          total += price;
          return { row: s.row, seat: s.seat, type: s.type, price: price };
        });

        const now = new Date();
        booking.assignedSeats = assigned;
        booking.totalAmount = parseFloat(total.toFixed(2));
        booking.stage = 'Stage 3: Customer Confirmation';
        booking.status = 'Pending-CustomerConfirm';
        booking.slaGoal = new Date(now.getTime() + 30 * 60 * 1000).toISOString();
        booking.slaDeadline = new Date(now.getTime() + 2 * 60 * 60 * 1000).toISOString();

        booking.logs.push({
          timestamp: now.toISOString(),
          stage: 'Stage 2: Availability Check',
          message: `Theatre Staff assigned seats: ${assigned.map(a => `${a.row}${a.seat} (${a.type})`).join(', ')}. Total Price calculated: $${booking.totalAmount}.`
        });
        booking.logs.push({
          timestamp: now.toISOString(),
          stage: 'Stage 3: Customer Confirmation',
          message: `Automated confirmation invitation sent to customer at ${booking.customer.email}.`
        });

        return sendJSON(200, booking);
      }

      // POST /api/cases/:id/customer-confirm (Stage 3)
      if (pathname.includes('/customer-confirm')) {
        const caseId = pathname.split('/')[3];
        const booking = store.cases.find(c => c.id === caseId);
        if (!booking) return sendJSON(404, { error: 'Case not found' });

        const { action } = body;
        const now = new Date();

        if (action === 'DECLINE') {
          booking.stage = 'Alternate Stage: Booking Cancelled';
          booking.status = 'Resolved-Cancelled';
          booking.assignedSeats = [];
          booking.logs.push({
            timestamp: now.toISOString(),
            stage: 'Stage 3: Customer Confirmation',
            message: 'Customer declined booking confirmation. Temporary seat locks released.'
          });
          return sendJSON(200, booking);
        }

        booking.stage = 'Stage 4: Booking Processing';
        booking.status = 'Pending-Payment';
        booking.logs.push({
          timestamp: now.toISOString(),
          stage: 'Stage 3: Customer Confirmation',
          message: 'Customer confirmed seat selection & ticket pricing. Proceeding to payment fulfillment.'
        });

        return sendJSON(200, booking);
      }

      // POST /api/cases/:id/process-payment (Stage 4)
      if (pathname.includes('/process-payment')) {
        const caseId = pathname.split('/')[3];
        const booking = store.cases.find(c => c.id === caseId);
        if (!booking) return sendJSON(404, { error: 'Case not found' });

        const now = new Date();
        const txnId = `TXN-${Math.floor(100000 + Math.random() * 900000)}`;

        booking.paymentDetails = {
          transactionId: txnId,
          method: body.paymentMethod || 'Credit Card (Simulated REST)',
          timestamp: now.toISOString(),
          amount: booking.totalAmount,
          status: 'SUCCESS'
        };

        booking.stage = 'Stage 5: Confirmation & Resolution';
        booking.status = 'Pending-Fulfilled';
        booking.logs.push({
          timestamp: now.toISOString(),
          stage: 'Stage 4: Booking Processing',
          message: `Connect-REST Payment Gateway authorized $${booking.totalAmount}. Txn ID: ${txnId}.`
        });

        return sendJSON(200, booking);
      }

      // POST /api/cases/:id/generate-ticket (Stage 5)
      if (pathname.includes('/generate-ticket')) {
        const caseId = pathname.split('/')[3];
        const booking = store.cases.find(c => c.id === caseId);
        if (!booking) return sendJSON(404, { error: 'Case not found' });

        const now = new Date();
        const ticketNo = `ETK-${booking.id.replace('BK-', '')}-${Math.floor(100 + Math.random() * 900)}`;

        booking.eTicket = {
          ticketNumber: ticketNo,
          issuedAt: now.toISOString(),
          qrData: `CINEWAVE|${booking.id}|${ticketNo}|${booking.customer.name}|SEATS:${booking.assignedSeats.map(a=>a.row+a.seat).join(',')}`
        };

        booking.stage = 'Stage 5: Confirmation & Resolution';
        booking.status = 'Resolved-Completed';
        booking.resolvedAt = now.toISOString();

        booking.logs.push({
          timestamp: now.toISOString(),
          stage: 'Stage 5: Confirmation & Resolution',
          message: `E-Ticket generated (#${ticketNo}) with embedded QR Code payload.`
        });
        booking.logs.push({
          timestamp: now.toISOString(),
          stage: 'Stage 5: Confirmation & Resolution',
          message: `Automated confirmation email and SMS dispatched to ${booking.customer.email}. Case resolved as Resolved-Completed.`
        });

        return sendJSON(200, booking);
      }

      // POST /api/cases/:id/reject
      if (pathname.includes('/reject')) {
        const caseId = pathname.split('/')[3];
        const booking = store.cases.find(c => c.id === caseId);
        if (!booking) return sendJSON(404, { error: 'Case not found' });

        const now = new Date();
        booking.stage = 'Alternate Stage: Booking Rejected';
        booking.status = 'Resolved-Rejected';
        booking.resolvedAt = now.toISOString();
        booking.logs.push({
          timestamp: now.toISOString(),
          stage: 'Alternate Stage',
          message: `Booking rejected by Theatre Staff. Reason: ${body.reason || 'Show Sold Out'}.`
        });

        return sendJSON(200, booking);
      }
    });
    return;
  }

  // --- REPORT ENDPOINTS ---
  if (method === 'GET' && pathname === '/api/reports/summary') {
    const totalCases = store.cases.length;

    // Worker Metrics: Pending Applied Customer Requests & Requested Seats
    const pendingAppliedCases = store.cases.filter(c => c.status === 'Pending-AvailabilityCheck');
    const appliedRequestsCount = pendingAppliedCases.length;
    let appliedSeatsCount = 0;
    pendingAppliedCases.forEach(c => { appliedSeatsCount += (c.seatCount || 0); });

    // Manager / Owner Metrics: Booked Customers, Booked Seats, & Total Cost / Revenue Collected
    const bookedCases = store.cases.filter(c => c.status === 'Resolved-Completed' || c.status === 'Pending-Fulfilled' || c.status === 'Pending-Payment');
    const bookedCustomersCount = store.cases.filter(c => c.status === 'Resolved-Completed').length;

    let bookedSeatsCount = 0;
    let totalRevenue = 0;
    bookedCases.forEach(c => {
      totalRevenue += (c.totalAmount || 0);
      bookedSeatsCount += (c.assignedSeats || []).length || (c.seatCount || 0);
    });

    const slaBreaches = store.cases.filter(c => c.slaBreached).length;

    return sendJSON(200, {
      totalCases,
      appliedRequestsCount,
      appliedSeatsCount,
      bookedCustomersCount,
      bookedSeatsCount,
      totalRevenue: parseFloat(totalRevenue.toFixed(2)),
      slaBreaches
    });
  }

  if (method === 'GET' && pathname === '/api/reports/occupancy') {
    const showStats = {};
    store.shows.forEach(show => {
      showStats[show.id] = {
        showId: show.id,
        movieTitle: show.movieTitle,
        showTime: `${show.showDate} ${show.showTime}`,
        totalCapacity: 32,
        bookedSeats: 0,
        totalCostCollected: 0
      };
    });

    store.cases.forEach(c => {
      if (c.status !== 'Resolved-Cancelled' && c.status !== 'Resolved-Rejected') {
        if (showStats[c.showId]) {
          const seats = (c.assignedSeats || []).length || (c.seatCount || 0);
          showStats[c.showId].bookedSeats += seats;
          showStats[c.showId].totalCostCollected += (c.totalAmount || 0);
        }
      }
    });

    const report = Object.values(showStats).map(s => ({
      ...s,
      totalCostCollected: parseFloat(s.totalCostCollected.toFixed(2)),
      occupancyPct: Math.min(100, Math.round((s.bookedSeats / s.totalCapacity) * 100))
    }));
    return sendJSON(200, report);
  }

  if (method === 'GET' && pathname === '/api/reports/sla-compliance') {
    const report = store.cases.map(c => ({
      caseId: c.id,
      customerName: c.customer ? c.customer.name : 'N/A',
      stage: c.stage,
      status: c.status,
      breached: c.slaBreached || false
    }));
    return sendJSON(200, report);
  }

  // Static File Server
  let filePath = path.join(__dirname, 'public', pathname === '/' ? 'index.html' : pathname);
  const ext = path.extname(filePath);
  const contentType = mimeTypes[ext] || 'text/plain';

  fs.readFile(filePath, (err, content) => {
    if (err) {
      if (err.code === 'ENOENT') {
        res.writeHead(404, { 'Content-Type': 'text/html' });
        res.end('<h1>404 Not Found</h1>');
      } else {
        res.writeHead(500);
        res.end(`Server Error: ${err.code}`);
      }
    } else {
      res.writeHead(200, { 'Content-Type': contentType });
      res.end(content, 'utf-8');
    }
  });
});

setInterval(() => {
  const now = new Date();
  store.cases.forEach(c => {
    if (c.status === 'Pending-AvailabilityCheck' && c.slaGoal) {
      if (new Date(c.slaGoal) < now && !c.slaGoalNotified) {
        c.slaGoalNotified = true;
        c.slaBreached = true;
        c.logs.push({
          timestamp: now.toISOString(),
          stage: 'Stage 2: Availability Check',
          message: '⚠️ SLA Goal breached (15m)! Escalation notice sent to Theatre Ops Manager.'
        });
      }
    }
  });
}, 10000);

server.listen(PORT, () => {
  console.log(`=======================================================`);
  console.log(` CineWave Entertainment Movie Ticket Booking System `);
  console.log(` Pega Application Blueprint Standalone Server Running `);
  console.log(` Server URL: http://localhost:${PORT} `);
  console.log(`=======================================================`);
});
