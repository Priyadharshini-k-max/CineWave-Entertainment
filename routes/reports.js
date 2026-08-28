const express = require('express');
const router = express.Router();

module.exports = function(store) {

  // Overall KPI Summary
  router.get('/summary', (req, res) => {
    const totalCases = store.cases.length;
    const completed = store.cases.filter(c => c.status === 'Resolved-Completed').length;
    const pending = store.cases.filter(c => c.status.startsWith('Pending-')).length;
    const cancelled = store.cases.filter(c => c.status === 'Resolved-Cancelled' || c.status === 'Resolved-Rejected').length;

    let totalRevenue = 0;
    store.cases.forEach(c => {
      if (c.status === 'Resolved-Completed' || c.status === 'Pending-Payment' || c.status === 'Pending-Fulfilled') {
        totalRevenue += (c.totalAmount || 0);
      }
    });

    const slaBreaches = store.cases.filter(c => c.slaBreached).length;

    res.json({
      totalCases,
      completed,
      pending,
      cancelled,
      totalRevenue: parseFloat(totalRevenue.toFixed(2)),
      slaBreaches
    });
  });

  // Report Definition 1: Occupancy Rate per Movie & Theatre
  router.get('/occupancy', (req, res) => {
    const showStats = {};

    store.shows.forEach(show => {
      showStats[show.id] = {
        showId: show.id,
        movieTitle: show.movieTitle,
        theatreId: show.theatreId,
        showTime: `${show.showDate} ${show.showTime}`,
        totalCapacity: 32, // 4 rows x 8 seats
        bookedSeats: 0
      };
    });

    store.cases.forEach(c => {
      if (c.status !== 'Resolved-Cancelled' && c.status !== 'Resolved-Rejected') {
        if (showStats[c.showId]) {
          showStats[c.showId].bookedSeats += (c.assignedSeats || []).length || (c.seatCount || 0);
        }
      }
    });

    const reportData = Object.values(showStats).map(s => {
      const occupancyPct = Math.min(100, Math.round((s.bookedSeats / s.totalCapacity) * 100));
      return {
        ...s,
        occupancyPct: occupancyPct
      };
    });

    res.json(reportData);
  });

  // Report Definition 2: Revenue by Theatre & Movie
  router.get('/revenue', (req, res) => {
    const revenueByMovie = {};
    const revenueByLocation = {};

    store.cases.forEach(c => {
      if (c.status === 'Resolved-Completed' || c.status === 'Pending-Fulfilled') {
        const movie = c.movieTitle || 'Unknown Movie';
        const theatre = c.theatreName || 'Unknown Cinema';
        const amt = c.totalAmount || 0;

        revenueByMovie[movie] = (revenueByMovie[movie] || 0) + amt;
        revenueByLocation[theatre] = (revenueByLocation[theatre] || 0) + amt;
      }
    });

    res.json({
      byMovie: Object.keys(revenueByMovie).map(m => ({ movie: m, revenue: parseFloat(revenueByMovie[m].toFixed(2)) })),
      byLocation: Object.keys(revenueByLocation).map(l => ({ location: l, revenue: parseFloat(revenueByLocation[l].toFixed(2)) }))
    });
  });

  // Report Definition 3: SLA Compliance Report
  router.get('/sla-compliance', (req, res) => {
    const slaDetails = store.cases.map(c => {
      const now = new Date();
      const isGoalMissed = c.slaGoal && new Date(c.slaGoal) < now && c.status === 'Pending-AvailabilityCheck';
      const isDeadlineMissed = c.slaDeadline && new Date(c.slaDeadline) < now && c.status.startsWith('Pending-');

      return {
        caseId: c.id,
        customerName: c.customer ? c.customer.name : 'N/A',
        stage: c.stage,
        status: c.status,
        slaGoal: c.slaGoal,
        slaDeadline: c.slaDeadline,
        goalMissed: isGoalMissed,
        deadlineMissed: isDeadlineMissed,
        breached: c.slaBreached || isGoalMissed || isDeadlineMissed
      };
    });

    res.json(slaDetails);
  });

  return router;
};
