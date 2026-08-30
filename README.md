# Pega National Internship Program - Capstone Project
## Movie Ticket Booking Management Application (CineWave Entertainment)

**Program Name:** Pega's National Internship Program (5 Weeks / 60 Learning Hours)  
**Provider:** SmartBridge / Pega Academy  
**Domain:** Application Development (Low-Code Case Management)  

---

## 1. Executive Summary & Business Problem

**CineWave Entertainment** operates a chain of multi-screen cinema theatres across major metropolitan locations. Historically, movie ticket reservations, seat assignments, and customer notifications were handled via manual emails and offline channels, resulting in double-booking risks, delayed confirmations, lack of operational visibility, and poor customer experience.

### Target Solution Objectives
The **Movie Ticket Booking Management System** built on the **Pega Platform** automates the end-to-end ticket booking lifecycle from initial customer request to seat allocation, payment settlement, and automated e-ticket dispatch.

---

## 2. Enterprise Class Structure (ECS) & RuleSets

Pega's Enterprise Class Structure (ECS) ensures enterprise-grade reusability, governance, and clean separation between organization assets, framework rules, and implementation logic.

```
                              [ Ultimate Base Class: (@baseclass) ]
                                               |
                                       [ Work- / Data- ]
                                               |
                                     [ CineWave (Org Class) ]
                                               |
                                 [ Ent (Division) / Ops (Unit) ]
                                               |
               +-------------------------------+-------------------------------+
               |                                                               |
[ CineWave-FW-BookingFW- (Framework Layer) ]              [ CineWave-Booking- (App Implementation) ]
               |                                                               |
 [ ...Work-TicketBooking ]                                  [ ...Work-TicketBooking ]
```

### Class Hierarchy Table

| Class Type | Class Name | Purpose / Description |
| :--- | :--- | :--- |
| **Org Class** | `CineWave-` | Root organization class containing enterprise-wide assets. |
| **Division Class** | `CineWave-Ent-` | Division-level rules for Entertainment operations. |
| **Framework Work Class** | `CineWave-FW-BookingFW-Work-TicketBooking` | Generic ticket booking case type logic reusable across brand subsidiaries. |
| **Implementation Work Class**| `Work-CineWave-Booking-Work-TicketBooking` | Implementation class for CineWave Entertainment's ticket booking case type. |
| **Data Classes** | `CineWave-Data-Customer`, `CineWave-Data-Theatre`, `CineWave-Data-MovieShow`, `CineWave-Data-SeatAvailability`, `CineWave-Data-BookingRecord` | Business entity schemas and data models. |
| **Integration Layer** | `CineWave-Int-PaymentGateway`, `CineWave-Int-NotificationService` | Data connectors, service definitions, request/response models. |

---

## 3. Project User Stories Mapping (Skill Wallet Workspace)

| User Story ID | User Story Title | Target Stage | Description & Acceptance Criteria |
| :--- | :--- | :--- | :--- |
| **US-001** | Submit Movie Ticket Request | Stage 1 | Collect Customer Name, Email, Phone, Preferred Location, Movie, Show Date, Time, and Requested Seat Count. |
| **US-002** | Check Show & Seat Availability | Stage 2 | Route to Theatre Staff work queue. Staff views interactive screen grid, checks seat availability, and locks selected seats. |
| **US-003** | Calculate Booking Cost | Stage 2 | Execute Decision Table (`CalculateTicketPricing`) based on Seat Type (Standard/Recliner/VIP), Weekend surcharge, and Loyalty discounts. |
| **US-004** | Customer Confirmation | Stage 3 | Send automated confirmation invitation to customer. Capture customer acceptance or cancellation. |
| **US-005** | Process Payment & Lock Seats | Stage 4 | Invoke REST Payment Gateway service (`Connect-REST`), lock seat inventory status to `Booked`. |
| **US-006** | Issue E-Ticket & Resolve Case | Stage 5 | Render HTML-to-PDF E-Ticket with embedded QR Code payload, dispatch email/SMS, and resolve case as `Resolved-Completed`. |

---

## 4. Case Lifecycle Architecture (`Work-CineWave-Booking-Work-TicketBooking`)

```mermaid
graph LR
    subgraph Stage1["1. Request Booking (Create)"]
        S1A["Collect Customer Details"] --> S1B["Select Movie & Show Details"]
    end
    subgraph Stage2["2. Availability Check"]
        S2A["Check & Assign Seating"] --> S2B{"Validate Show Status"}
    end
    subgraph Stage3["3. Customer Confirmation"]
        S3A["Send Booking Details"] --> S3B["Capture Customer Acceptance"]
    end
    subgraph Stage4["4. Booking Processing"]
        S4A["Process Payment"] --> S4B["Update Seating Inventory"] --> S4C["Update Case Status"]
    end
    subgraph Stage5["5. Confirmation & Resolution"]
        S5A["Generate E-Ticket"] --> S5B["Send Email/SMS"] --> S5C["Resolve Completed"]
    end

    Stage1 --> Stage2
    Stage2 -->|Seats Available| Stage3
    Stage2 -->|Seats Sold Out| Alt1["Alternate Stage: Rejected (Resolve-Rejected)"]
    Stage3 -->|Accepted| Stage4
    Stage3 -->|Declined / SLA Expiration| Alt2["Alternate Stage: Cancelled (Resolve-Cancelled)"]
    Stage4 --> Stage5
```

---

## 5. Personas, Portals & Access Control

| Persona | Portal Name | Access Group | Primary Functions |
| :--- | :--- | :--- | :--- |
| **Customer** | Self-Service Web Portal | `CineWave:Customer` | Submits booking requests, selects shows, reviews seat pricing, and confirms/declines booking. |
| **Theatre Staff / Operator** | Theatre Ops Portal | `CineWave:TheatreStaff` | Manages pending worklist, views interactive auditorium seat grid, checks availability, and locks seats. |
| **Booking Manager** | Manager Workspace | `CineWave:BookingManager` | Monitors case queues, handles SLA escalations, approves refunds, and views screen occupancy & revenue reports. |
| **System Automation** | Background Engine | `CineWave:SysAdmin` | Executes SLA timers, Queue Processors, REST payment calls, and PDF E-Ticket generation. |

---

## 6. Business Logic, Decision Tables & SLAs

### Dynamic Pricing Engine (`Rule-Declare-DecisionTable: CalculateTicketPricing`)
* **Inputs:** `.SeatType` (Standard, Recliner, VIP), `.ShowDate` (IsWeekend?), `.LoyaltyTier` (Standard, Silver, Gold, VIP)
* **Logic:**
  * `VIP`: Base Price &times; 1.5 + $5.00
  * `Recliner`: Base Price &times; 1.3 + $3.00
  * `Standard`: Base Price &times; (1.1 if Weekend else 1.0)
  * `Gold/VIP Tier`: 10% Discount (Weekend) / 15% Discount (Weekday)

### Service Level Agreements (SLAs)
1. **`AvailabilityCheck_SLA` (Theatre Staff Assignment):**
   * **Goal:** 15 Minutes &rarr; Sends notification reminder to Theatre Manager.
   * **Deadline:** 1 Hour &rarr; Increases assignment urgency by +30, escalates case to Manager Worklist.
2. **`CustomerConfirm_SLA` (Customer Acceptance):**
   * **Goal:** 30 Minutes &rarr; Sends SMS reminder with direct confirmation link.
   * **Deadline:** 2 Hours &rarr; Auto-cancels case (`Resolved-Cancelled`) and releases temporary seat locks.

---

## 7. How to Run the Application Locally

### Prerequisites
* **Node.js** (v18+ recommended, built with zero external dependencies)

### Execution Steps
1. Clone or download this repository.
2. Open terminal in the project directory:
   ```bash
   node server.js
   ```
3. Open your web browser and navigate to:
   ```text
   http://localhost:3000
   ```

---

## 8. Verification & Test Evidence

### End-to-End Test Execution (`BK-10003`)
- **Customer:** Bruce Wayne (VIP Loyalty Tier)
- **Requested Show:** *Inception: Beyond Reality* (CineWave Downtown Cineplex, 2 Seats)
- **Staff Seat Selection:** `D1` (VIP) & `D2` (VIP)
- **Calculated Total:** `$52.20` (Base $16 &times; 1.5 + $5 - 10% VIP Discount = $26.10/seat)
- **Payment & Resolution:** Authorized via simulated REST Payment Gateway (`TXN-624270`), E-Ticket `#ETK-10003-404` issued with embedded Base64 QR code.
- **Final Status:** `Resolved-Completed`.
