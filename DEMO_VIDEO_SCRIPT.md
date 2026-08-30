# Google Drive Demo Video Script
## Pega National Internship Project: Movie Ticket Booking Management Application

Use this script while recording your 3 to 5-minute screen recording video to upload to Google Drive for SmartBridge evaluation.

---

## Video Recording Outline (3 to 5 Minutes)

### Part 1: Introduction (30 Seconds)
* **What to Show:** Show your browser open at `http://localhost:3000` displaying the **CineWave Entertainment** header and persona tabs.
* **What to Say:**
  > "Hello everyone, my name is [Your Name], and this is my capstone project presentation for Pega's National Internship Program powered by SmartBridge. My project is the Movie Ticket Booking Management Application built for CineWave Entertainment."

### Part 2: Architecture & Case Lifecycle (45 Seconds)
* **What to Show:** Point to the header showing `Pega Case Type: Work-CineWave-Booking-Work-TicketBooking`.
* **What to Say:**
  > "The application implements Pega's Enterprise Class Structure under the organization CineWave. It follows a 5-stage case lifecycle: Stage 1 for Request Booking, Stage 2 for Availability Check by Theatre Staff, Stage 3 for Customer Confirmation, Stage 4 for Payment & Inventory Lock, and Stage 5 for E-Ticket Generation and Resolution."

### Part 3: Live Demonstration of User Stories (2 Minutes)

#### Step A: Customer Booking Request (Stage 1 - US-001)
* **What to Show:** Select **Customer Portal**, fill out the form (Name: Eleanor Vance, Loyalty Tier: Gold, Seats: 2, Movie: *Inception: Beyond Reality*), and click **Submit Booking Request**.
* **What to Say:**
  > "In Stage 1, the customer submits a booking request. When I click submit, Case BK-10003 is instantiated with status Pending-AvailabilityCheck and automatically routed to the Theatre Staff Work Queue."

#### Step B: Theatre Staff Seat Allocation (Stage 2 - US-002 & US-003)
* **What to Show:** Switch to **Theatre Staff Ops** tab, click on `BK-10003` in the worklist, view the interactive auditorium seat map, select seats `D1` and `D2` (VIP), and click **Lock Seats & Advance Stage**.
* **What to Say:**
  > "In Stage 2, Theatre Staff opens the case from the work queue to review screen availability. Selecting VIP seats D1 and D2 triggers Pega's Decision Table to calculate dynamic ticket pricing, applying the VIP surcharge and 10% Gold loyalty discount. Locking the seats advances the case to Stage 3."

#### Step C: Customer Confirmation & Payment (Stage 3 & 4 - US-004 & US-005)
* **What to Show:** Switch back to **Customer Portal**, click **Confirm & Proceed to Pay**, then click **Pay via Payment Gateway**.
* **What to Say:**
  > "In Stage 3, the customer receives the confirmation invite and accepts the pricing. In Stage 4, payment is authorized via simulated Connect-REST payment gateway, and the seat inventory status is locked to Booked."

#### Step D: E-Ticket Generation & Resolution (Stage 5 - US-006)
* **What to Show:** Click **View E-Ticket Pass** to open the modal ticket displaying customer details, movie poster, seat numbers, total paid, and embedded QR code payload.
* **What to Say:**
  > "In Stage 5, the automated system generates an HTML-to-PDF E-Ticket with an embedded QR code pass, dispatches confirmation emails, and resolves the case as Resolved-Completed."

### Part 4: Manager Analytics & SLA Reports (45 Seconds)
* **What to Show:** Click on **Manager Workspace** tab to display KPI cards, Screen Occupancy table, and SLA Compliance report. Switch to **System Automation & Logs** to show the audit trail.
* **What to Say:**
  > "Finally, the Manager Workspace gives real-time operational visibility into total booking volume, completed revenue, screen occupancy rates, and SLA compliance metrics. Thank you!"
