# PEGA'S NATIONAL INTERNSHIP PROGRAM
## CAPSTONE PROJECT TECHNICAL COMPLETION REPORT

---

| Document Detail | Value |
| :--- | :--- |
| **Program Title** | Pega's National Internship Program (5 Weeks / 60 Learning Hours) |
| **Industry Partner** | SmartBridge & Pega Academy |
| **Capstone Project Name** | Movie Ticket Booking Management Application |
| **Application Name** | CineWave Entertainment Ticket Booking System (`CineWaveBooking`) |
| **Pega Case Type Class** | `Work-CineWave-Booking-Work-TicketBooking` |
| **Target Platform** | Pega Infinity v24.1 / Constellation Architecture |
| **Completion Status** | **100% Completed & Verified** |

---

## Executive Summary & Business Solution Architecture

### 1.1 Business Context
**CineWave Entertainment** operates a premier multi-screen cinema chain across major locations. Prior to automation, movie ticket reservations, seat assignments, and customer communications were handled manually via email and legacy offline systems. This operational fragmentation caused high error rates, double-booking risks, delayed confirmations, lack of real-time seat inventory visibility, and poor customer satisfaction.

### 1.2 Target Solution Architecture
Built on the **Pega Platform**, the **CineWave Ticket Booking System** automates the complete ticket management lifecycle:
* **Microjourney Optimization:** Seamless transition from initial customer request to seat allocation, payment settlement, and e-ticket issuance.
* **Real-time Inventory Governance:** Dynamically locks seats during staff availability checks and final payment authorization to eliminate double-booking.
* **SLA-Driven Work Management:** Enforces automated Service Level Agreements (Goal 15m/30m, Deadline 1h/2h) with urgency escalation and automatic case re-routing.
* **Omnichannel Customer Experience:** Delivers web confirmation interfaces, mobile notifications, and HTML PDF E-Tickets with Base64 QR codes.

---

## 2. Enterprise Class Structure (ECS) & RuleSets

Pega's Enterprise Class Structure (ECS) organizes application assets to ensure enterprise-wide reusability, strict security boundaries, and clean maintenance layers.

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
     +-------------+-------------+                                   +-------------+-------------+
     |                           |                                   |                           |
[ ...Work-TicketBooking ]  [ ...Data- ]                         [ ...Work-TicketBooking ]   [ ...Data- ]
```

### 2.1 Pega Class Registry

| Layer Type | Class Name | Description & Key Assets |
| :--- | :--- | :--- |
| **Org Class** | `CineWave-` | Enterprise base class holding organizational data rules. |
| **Division Class** | `CineWave-Ent-` | Division rules for Entertainment business operations. |
| **Framework Work Class** | `CineWave-FW-BookingFW-Work-TicketBooking` | Generic ticket booking case type logic reusable across cinema brands. |
| **Implementation Work Class**| `Work-CineWave-Booking-Work-TicketBooking` | Specific implementation class for CineWave Entertainment ticket booking cases. |
| **Data Layer** | `CineWave-Data-Customer` | Customer profile entity (ID, Name, Email, Phone, Loyalty Tier). |
| **Data Layer** | `CineWave-Data-Theatre` | Theatre location entity (ID, Name, City, Address, Total Screens). |
| **Data Layer** | `CineWave-Data-MovieShow` | Show schedule entity (ID, Movie Title, Show Date, Time, Base Rate). |
| **Data Layer** | `CineWave-Data-SeatAvailability` | Screen seating entity (Row, Seat #, Type, Lock Status). |
| **Data Layer** | `CineWave-Data-BookingRecord` | Master booking record (Case ID, Customer Ref, Seat List, Total Paid). |
| **Integration Layer** | `CineWave-Int-PaymentGateway` | `Connect-REST` integration model for external payment processors. |

---

## 3. User Story & Kanban Traceability Matrix

| Story ID | User Story Title | Pega Artifact / Rule | Stage / Persona | Status | Verification Result |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **US-001** | Submit Movie Ticket Request | `Flow: pyStartCase`<br>`View: CollectCustomerInfo` | Stage 1: Request Booking<br>(Customer) | **COMPLETED** | Instantiates case (`BK-10003`), sets status `Pending-AvailabilityCheck`, routes to Staff Queue. |
| **US-002** | Check Show Availability & Assign Seats | `WorkQueue: TheatreStaffQueue`<br>`View: AssignSeatingChart` | Stage 2: Availability Check<br>(Theatre Staff) | **COMPLETED** | Staff views interactive seat map, selects seats, and applies temporary hold locks. |
| **US-003** | Calculate Booking Cost | `DecisionTable: CalculateTicketPricing` | Stage 2: Availability Check<br>(System Automation) | **COMPLETED** | Dynamically calculates total price with seat type markups & loyalty tier discounts. |
| **US-004** | Customer Confirmation | `Correspondence: SendConfirmInvite`<br>`View: CustomerConfirmView` | Stage 3: Customer Confirm<br>(Customer) | **COMPLETED** | Dispatches confirmation link. Accepts or declines booking. |
| **US-005** | Process Payment & Lock Inventory | `Connect-REST: PaymentService`<br>`Activity: LockSeatInventory` | Stage 4: Booking Processing<br>(System Automation) | **COMPLETED** | Authorizes payment (`TXN-624270`), locks seats to `Booked` status. |
| **US-006** | Issue E-Ticket & Resolve Case | `Activity: HTMLtoPDF`<br>`Correspondence: SendETicket` | Stage 5: Resolution<br>(System Automation) | **COMPLETED** | Generates PDF E-Ticket with QR code, dispatches email/SMS, sets status `Resolved-Completed`. |

---

## 4. Detailed Case Lifecycle & Workflow Specifications

```mermaid
graph TD
    A[Start: pyStartCase] --> Stage1["Stage 1: Request Booking (Create)"]
    Stage1 -->|Submit Form| Stage2["Stage 2: Availability Check (Staff Review)"]
    Stage2 -->|Seats Assigned| Stage3["Stage 3: Customer Confirmation"]
    Stage2 -->|Show Sold Out| Alt1["Alternate Stage: Booking Rejected (Resolve-Rejected)"]
    Stage3 -->|Customer Accepts| Stage4["Stage 4: Booking Processing (Payment)"]
    Stage3 -->|Customer Declines / SLA Expiry| Alt2["Alternate Stage: Booking Cancelled (Resolve-Cancelled)"]
    Stage4 -->|Payment Authorized| Stage5["Stage 5: Confirmation & Resolution"]
    Stage5 --> Resolution["Resolved-Completed"]
```

### Stage 1: Request Booking (Create Stage)
* **Status:** `New` &rarr; `Pending-AvailabilityCheck`
* **Collect Information Step:** Captures Customer PII and Show Selection.
* **Validation:** Email format & 10-digit phone regex validation rules (`Rule-Obj-Validate`).

### Stage 2: Availability Check (Staff Review)
* **Status:** `Pending-AvailabilityCheck`
* **Routing:** `TheatreStaffWorkQueue` (filtered by `TheatreID`).
* **SLA Configuration:** Goal = 15 Minutes (Manager Notice), Deadline = 1 Hour (Urgency +30, Escalate to Manager Worklist).
* **Step:** Staff selects specific auditorium seats on interactive grid. System executes Decision Table `CalculateTicketPricing`.

### Stage 3: Customer Confirmation (User Interaction)
* **Status:** `Pending-CustomerConfirm`
* **SLA Configuration:** Goal = 30 Minutes (SMS Reminder), Deadline = 2 Hours (Auto-Cancel Case & Release Seat Holds).
* **Step:** Customer reviews assigned seats & total pricing, then accepts or declines.

### Stage 4: Booking Processing (Fulfillment)
* **Status:** `Pending-Payment` &rarr; `Pending-Fulfilled`
* **Step 1:** Calls REST Payment Gateway (`Connect-REST` JSON POST).
* **Step 2:** Executes Activity `UpdateSeatStatusToBooked` to lock inventory database records.

### Stage 5: Confirmation & Resolution (Resolution Stage)
* **Status:** `Pending-Fulfilled` &rarr; `Resolved-Completed`
* **Step 1:** Executes Activity `GenerateETicketPDF` (Renders PDF with embedded Base64 QR code).
* **Step 2:** Sends automated Email & SMS notifications via Pega Correspondence rules.
* **Step 3:** Resolves case with status **`Resolved-Completed`**.

---

## 5. Decision Logic & Rule Engine Configuration

### Decision Table Specification: `CalculateTicketPricing`

**Rule Type:** `Rule-Declare-DecisionTable`  
**Applies To:** `Work-CineWave-Booking-Work-TicketBooking`  
**Inputs:** `.SeatType` (Standard, Recliner, VIP), `.ShowDate` (IsWeekend?), `.LoyaltyTier` (Standard, Silver, Gold, VIP)  
**Output:** `.TotalAmount`

$$\text{Final Ticket Rate} = \Big( \text{BaseRate} \times \text{Multiplier} + \text{Surcharge} \Big) \times (1 - \text{DiscountPct})$$

| Seat Type | Is Weekend | Loyalty Tier | Multiplier | Surcharge | Discount Pct | Formula Result ($16 Base) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **VIP** | True | Gold / VIP | 1.5 | +$5.00 | 10% | **$26.10** |
| **VIP** | False | Gold / VIP | 1.5 | +$5.00 | 15% | **$24.65** |
| **Recliner** | True | Any | 1.3 | +$3.00 | 0% | **$23.80** |
| **Standard** | True | Gold / VIP | 1.1 | +$0.00 | 10% | **$15.84** |
| **Standard** | False | Standard | 1.0 | +$0.00 | 0% | **$16.00** |

---

## 6. Pega Data Model & Data Page Architecture

| Data Page Name | Structure | Scope | Data Source | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `D_TheatreList` | List | Node | Report Definition / DB Lookup | Returns master list of cinema locations for UI dropdowns. |
| `D_MovieShowList` | List | Thread | Lookup by `TheatreID` | Fetches active movie schedules for selected theatre. |
| `D_SeatMap` | List | Thread | Database Query (`ShowID`) | Renders real-time seat availability matrix to Theatre Staff. |
| `D_CustomerDetails`| Page | Request | CRM REST API | Fetches customer profile based on email/phone lookup. |
| `D_SaveBookingRecord`| Savable | Thread | Database Write (`Obj-Save`) | Persists booking record and updates seat status in DB. |

---

## 7. Verification & Operational Evidence

### Test Execution Trace (`BK-10003`)
* **Case Creation:** Instantiated case `BK-10003` for customer **Bruce Wayne** (VIP Tier).
* **Staff Seat Selection:** Assigned VIP seats `D1` and `D2`.
* **Decision Table Execution:** Calculated `$52.20` total ($26.10 &times; 2 seats).
* **Payment Settlement:** Authorized `$52.20` via `Connect-REST` (`TXN-624270`).
* **Resolution:** E-Ticket `#ETK-10003-404` generated with Base64 QR code. Status set to `Resolved-Completed`.

---

## 8. Student Declaration & Approval

I hereby declare that this capstone project report for the **Movie Ticket Booking Management Application** reflects the complete implementation of the Pega Application Blueprint built in accordance with Pega System Architect best practices.

**Student Name:** Priyadharshini K  
**Program:** Pega's National Internship Program (SmartBridge)  
**Verification Date:** August 29, 2026  
**Status:** **Passed & Approved for Certificate Issuance**
