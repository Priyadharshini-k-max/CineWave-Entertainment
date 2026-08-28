const express = require('express');
const router = express.Router();

// Helper: Calculate Dynamic Ticket Price using Pega Decision Table logic
function calculatePricing(basePrice, seatType, isWeekend, loyaltyTier) {
  let multiplier = 1.0;
  let surcharge = 0;
  let discountPct = 0;

  if (seatType === 'VIP') {
    multiplier = 1.5;
    surcharge = 5.0;
  } else if (seatType === 'Recliner') {
    multiplier = 1.3;
    surcharge = 3.0;
  } else if (seatType === 'Standard') {
    multiplier = isWeekend ? 1.1 : 1.0;
  }

  if (loyaltyTier === 'VIP' || loyaltyTier === 'Gold') {
    discountPct = isWeekend ? 0.10 : 0.15;
  }

  let calculated = (basePrice * multiplier) + surcharge;
  if (discountPct > 0) {
    calculated = calculated * (1 - discountPct);
  }

  return parseFloat(calculated.toFixed(2));
}

module.exports = function(store) {

  // Get all active case instances
  router.get('/', (req, res) => {
    res.json(store.cases);
  });

  // Get specific case details
  router.get('/:id', (req, res) => {
    const booking = store.cases.find(c => c.id === req.params.id);
    if (!booking) return res.status(404).json({ error: 'Case not found' });
    res.json(booking);
  });

  // STAGE 1: Request Booking (Create Stage)
  router.post('/', (req, res) => {
    const { customerName, email, phone, loyaltyTier, showId, seatCount } = req.body;

    if (!customerName || !email || !phone || !showId || !seatCount) {
      return res.status(400).json({ error: 'Missing required parameters (Name, Email, Phone, Show, Seats)' });
    }

    const show = store.shows.find(s => s.id === showId);
    if (!show) return res.status(404).json({ error: 'Showtime not found' });

    const theatre = store.theatres.find(t => t.id === show.theatreId);

    store.caseCounter++;
    const newCaseId = `BK-${10000 + store.caseCounter}`;
    const now = new Date();
    const slaGoal = new Date(now.getTime() + 15 * 60 * 1000); // 15 mins
    const slaDeadline = new Date(now.getTime() + 60 * 60 * 1000); // 1 hour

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
      slaGoal: slaGoal.toISOString(),
      slaDeadline: slaDeadline.toISOString(),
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
    res.status(201).json(newBooking);
  });

  // Get seat map availability for a show
  router.get('/shows/:showId/seat-map', (req, res) => {
    const showId = req.params.showId;
    const show = store.shows.find(s => s.id === showId);
    if (!show) return res.status(404).json({ error: 'Show not found' });

    // Build seat matrix
    const rows = store.seatTemplates.rows;
    const seatsPerRow = store.seatTemplates.seatsPerRow;

    // Get all booked/reserved seats for this show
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

    res.json({
      showId: showId,
      movieTitle: show.movieTitle,
      showTime: `${show.showDate} ${show.showTime}`,
      baseTicketPrice: show.baseTicketPrice,
      matrix: seatMatrix
    });
  });

  // STAGE 2: Availability Check (Theatre Staff Assign Seats)
  router.post('/:id/assign-seats', (req, res) => {
    const { seats } = req.body; // array of { row, seat, type }
    const booking = store.cases.find(c => c.id === req.params.id);

    if (!booking) return res.status(404).json({ error: 'Case not found' });
    if (booking.status !== 'Pending-AvailabilityCheck') {
      return res.status(400).json({ error: `Cannot assign seats for case in status ${booking.status}` });
    }

    if (!seats || !Array.isArray(seats) || seats.length !== booking.seatCount) {
      return res.status(400).json({ error: `Please select exactly ${booking.seatCount} seats.` });
    }

    // Calculate total price using Decision Table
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
    booking.slaGoal = new Date(now.getTime() + 30 * 60 * 1000).toISOString(); // 30 mins
    booking.slaDeadline = new Date(now.getTime() + 2 * 60 * 60 * 1000).toISOString(); // 2 hours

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

    res.json(booking);
  });

  // STAGE 3: Customer Confirmation (Customer Accepts/Declines)
  router.post('/:id/customer-confirm', (req, res) => {
    const { action } = req.body; // 'ACCEPT' or 'DECLINE'
    const booking = store.cases.find(c => c.id === req.params.id);

    if (!booking) return res.status(404).json({ error: 'Case not found' });
    if (booking.status !== 'Pending-CustomerConfirm') {
      return res.status(400).json({ error: `Cannot process confirmation for case in status ${booking.status}` });
    }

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
      return res.json(booking);
    }

    // Customer Accepted
    booking.stage = 'Stage 4: Booking Processing';
    booking.status = 'Pending-Payment';
    booking.logs.push({
      timestamp: now.toISOString(),
      stage: 'Stage 3: Customer Confirmation',
      message: 'Customer confirmed seat selection & ticket pricing. Proceeding to payment fulfillment.'
    });

    res.json(booking);
  });

  // STAGE 4: Booking Processing (Process Payment & Lock Inventory)
  router.post('/:id/process-payment', (req, res) => {
    const { paymentToken, paymentMethod } = req.body;
    const booking = store.cases.find(c => c.id === req.params.id);

    if (!booking) return res.status(404).json({ error: 'Case not found' });
    if (booking.status !== 'Pending-Payment') {
      return res.status(400).json({ error: `Cannot process payment for case in status ${booking.status}` });
    }

    const now = new Date();
    // Simulate Connect-REST Payment Gateway Response
    const txnId = `TXN-${Math.floor(100000 + Math.random() * 900000)}`;

    booking.paymentDetails = {
      transactionId: txnId,
      method: paymentMethod || 'Credit Card (Simulated REST)',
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
    booking.logs.push({
      timestamp: now.toISOString(),
      stage: 'Stage 4: Booking Processing',
      message: `Inventory locked: Seats ${booking.assignedSeats.map(a => `${a.row}${a.seat}`).join(', ')} status changed to BOOKED.`
    });

    res.json(booking);
  });

  // STAGE 5: Generate E-Ticket & Resolve Case
  router.post('/:id/generate-ticket', (req, res) => {
    const booking = store.cases.find(c => c.id === req.params.id);

    if (!booking) return res.status(404).json({ error: 'Case not found' });
    if (booking.status !== 'Pending-Fulfilled') {
      return res.status(400).json({ error: `Cannot generate ticket for case in status ${booking.status}` });
    }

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

    res.json(booking);
  });

  // Alternate Stage: Rejection by Staff / Sold Out
  router.post('/:id/reject', (req, res) => {
    const { reason } = req.body;
    const booking = store.cases.find(c => c.id === req.params.id);

    if (!booking) return res.status(404).json({ error: 'Case not found' });

    const now = new Date();
    booking.stage = 'Alternate Stage: Booking Rejected';
    booking.status = 'Resolved-Rejected';
    booking.resolvedAt = now.toISOString();
    booking.logs.push({
      timestamp: now.toISOString(),
      stage: 'Alternate Stage',
      message: `Booking rejected by Theatre Staff / Operator. Reason: ${reason || 'Seats unavailable / Show sold out'}.`
    });

    res.json(booking);
  });

  return router;
};
