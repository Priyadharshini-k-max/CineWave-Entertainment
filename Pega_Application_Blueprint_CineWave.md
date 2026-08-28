# Pega Application Blueprint: CineWave Entertainment
## Multi-Theatre Movie Ticket Booking Management System

---

## 1. Executive Summary & Business Goal

### 1.1 Business Context
**CineWave Entertainment** operates a chain of multi-screen cinema theatres across major locations. Historically, ticket reservations, seat assignments, and customer notifications were managed via fragmented offline channels and email communications, leading to double-booking risks, delayed confirmations, poor seat utilization visibility, and inconsistent customer experience.

### 1.2 Target Solution Objectives
The **CineWave Movie Ticket Booking System** built on the **Pega Platform** automates the end-to-end booking lifecycle. Key objectives include:
* **End-to-End Automation:** Streamlining process flow from initial movie/show selection to seat lock, payment, and e-ticket dispatch.
* **Real-time Inventory Management:** Preventing overbooking by locking seats dynamically during staff availability checks and final payment processing.
* **Enhanced Visibility & Escalation Management:** Providing theatre operators and booking managers with real-time worklists, dashboards, and automated Service Level Agreements (SLAs).
* **Omnichannel Customer Experience:** Enabling seamless customer interactions, mobile-responsive notifications, and automated e-ticket issuance.

---

## 2. Enterprise Class Structure (ECS) & RuleSets

Pega's Enterprise Class Structure (ECS) guarantees reusability, maintainability, and clear separation between enterprise assets, framework assets, and implementation rules.

```
                                  [ Ultimate Base Class: (@baseclass) ]
                                                   |
                                           [ Work- / Data- ]
                                                   |
                                         [ CineWave (Org) ]
                                                   |
                                     [ Ent (Division) / Ops (Unit) ]
                                                   |
                   +-------------------------------+-------------------------------+
                   |                                                               |
    [ CineWave-FW-BookingFW- (Framework) ]                        [ CineWave-Booking- (App Layer) ]
                   |                                                               |
     +-------------+-------------+                                   +-------------+-------------+
     |                           |                                   |                           |
[ ...Work-TicketBooking ]  [ ...Data- ]                         [ ...Work-TicketBooking ]   [ ...Data- ]
```

### 2.1 Class Hierarchy Definition

| Layer | Class Name | Description |
| :--- | :--- | :--- |
| **Org Class** | `CineWave-` | Root organization class containing enterprise-wide data and reusable assets. |
| **Division Class** | `CineWave-Ent-` | Division-level rules for Entertainment operations. |
| **Framework Work Class** | `CineWave-FW-BookingFW-Work-TicketBooking` | Generic ticket booking case type logic reusable across subsidiary cinema brands. |
| **Implementation Work Class**| `Work-CineWave-Booking-Work-TicketBooking` | Specific implementation class for CineWave Entertainment's ticket booking case type. |
| **Data Layer** | `CineWave-Data-` | Data classes representing business entities (Customer, Theatre, Movie, Seat, Payment). |
| **Integration Layer** | `CineWave-Int-` | Data connectors, service definitions, request/response models for external APIs. |

### 2.2 RuleSets & Versioning Strategy
* `CineWave:01-01-01` - Application RuleSet containing core implementation rules.
* `CineWaveFW:01-01-01` - Framework RuleSet for enterprise reusable components.
* `CineWaveInt:01-01-01` - Integration RuleSet for Payment Gateway and Notification APIs.

---

## 3. Personas, User Roles, Access Groups & Security

```mermaid
graph TD
    A[User Request] --> B{Access Group Assignment}
    B -->|Customer Portal| C[Access Role: CineWave:Customer]
    B -->|Theatre Ops Portal| D[Access Role: CineWave:TheatreStaff]
    B -->|Manager Dashboard| E[Access Role: CineWave:BookingManager]
    B -->|Background Processing| F[Access Role: CineWave:SysAdmin]
```

### 3.1 Persona Matrix

| Persona | Role / Portal | Access Group | Primary Responsibilities |
| :--- | :--- | :--- | :--- |
| **Customer** | Self-Service Web/Mobile Portal | `CineWave:Customer` | Submits booking requests, selects preferred movie/show details, reviews assigned seats/pricing, and provides final booking acceptance. |
| **Theatre Staff / Operator** | Theatre Ops Portal (`CineWaveOpsPortal`) | `CineWave:TheatreStaff` | Reviews screen seating matrix, verifies seat availability, manually assigns/adjusts seats if necessary, and validates show readiness. |
| **Booking Manager** | Manager Workspace (`CineWaveManagerPortal`) | `CineWave:BookingManager` | Oversees pending work queues, handles SLA escalations, approves high-value bookings/refunds, and monitors real-time booking analytics. |
| **System Automation** | Background Batch / Queue Processor | `CineWave:SysAdmin` | Executes seat locking algorithms, payment gateway invocation, e-ticket PDF generation, and correspondence delivery. |

### 3.2 Security & Role-Based Access Control (RBAC)
* **Access Roles:** `CineWave:CustomerRole`, `CineWave:StaffRole`, `CineWave:ManagerRole`.
* **Privileges:**
  * `CanOverrideSeatAllocation`: Granted only to `CineWave:ManagerRole` to override locked seats.
  * `CanApproveRefunds`: Granted to `CineWave:ManagerRole`.
  * `CanViewPII`: Masked customer Phone/Email for `TheatreStaff` to satisfy data privacy compliance (ABAC policy).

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
    Stage2 -->|Seats Unavailable| Alt1["Stage: Rejected (Resolve-Rejected)"]
    Stage3 -->|Accepted| Stage4
    Stage3 -->|Declined / SLA Timeout| Alt2["Stage: Cancelled (Resolve-Cancelled)"]
    Stage4 --> Stage5
```

### 4.1 Stage & Step Detailed Configuration

#### **Stage 1: Request Booking (Create Stage - Primary)**
* **Stage Type:** Primary (Initialization)
* **Status on Entry:** `New`
* **Steps:**
  1. `CollectCustomerDetails` (Collect Information Step - View: `CollectCustomerInfo`)
     * Captures Customer Name, Email Address, Phone Number, Preferred Theatre Location.
  2. `SelectMovieAndShow` (Collect Information Step - View: `SelectMovieShowDetails`)
     * Dynamic dropdown selection for Movie Name, Theatre Location, Show Date, Show Timing, and Requested Seat Count.

#### **Stage 2: Availability Check (Staff Review - Primary)**
* **Stage Type:** Primary
* **Status on Entry:** `Pending-AvailabilityCheck`
* **Routing:** Routed to `TheatreStaffWorkQueue` (filtered by `TheatreID`).
* **SLA Configuration:** Goal = 15 mins, Deadline = 1 hour, Escalation = Transfer to Manager Worklist.
* **Steps:**
  1. `CheckAndAssignSeating` (User Step - View: `AssignSeatingChart`)
     * Theatre Staff views real-time interactive screen grid, checks seat availability, selects specific row/seat numbers, and marks temporary reservation.
  2. `ValidateShowStatus` (Decision Step / Validation Rule: `ValidateShowAvailability`)
     * Evaluates if showtime status is active (`Open`) and requested seats are unreserved.
     * *Conditional Routing:* If seats are unavailable or show is sold out, transitions to Alternate Stage **Booking Rejection**.

#### **Stage 3: Customer Confirmation (User Interaction - Primary)**
* **Stage Type:** Primary
* **Status on Entry:** `Pending-CustomerConfirm`
* **SLA Configuration:** Goal = 30 mins, Deadline = 2 hours, Action on Expiry = Auto-Cancel Case and release temporary seat hold.
* **Steps:**
  1. `SendBookingDetailsToCustomer` (Automated Correspondence Step)
     * Sends email/SMS containing showtime, assigned seat numbers, breakdown of ticket price, and secure confirmation web link.
  2. `CaptureCustomerAcceptance` (User Step - Web Assignment / Portal View: `ConfirmBookingView`)
     * Customer clicks confirmation link to review summary and accept/decline booking.
     * *Conditional Routing:* If declined, branch to Alternate Stage **Booking Cancellation**.

#### **Stage 4: Booking Processing (Fulfillment - Primary)**
* **Stage Type:** Primary
* **Status on Entry:** `Pending-Payment`
* **Steps:**
  1. `ProcessPayment` (Automated Step / Utility: `InvokePaymentGateway`)
     * Calls external Payment Service (`Connect-REST` to Stripe/Payment Gateway API).
     * Falls back to Manager Approval step if payment requires manual verification.
  2. `UpdateSeatingInventory` (Automated Step / Activity: `UpdateSeatStatusToBooked`)
     * Updates database record status for assigned seats from `Reserved` to `Booked`.
  3. `UpdateBookingCaseStatus` (Automated Step / Data Transform: `SetStatusFulfilled`)
     * Updates case status to `Pending-Fulfilled`.

#### **Stage 5: Confirmation & Resolution (Resolution Stage)**
* **Stage Type:** Resolution Stage
* **Status on Entry:** `Pending-Resolution`
* **Steps:**
  1. `GenerateETicket` (Automated Step / Utility: `CreateETicketPDF`)
     * Renders HTML-to-PDF template containing Booking Reference Number, Movie Poster, Screen #, Seat Numbers, and embedded QR Code.
  2. `SendTicketNotification` (Automated Correspondence Step: `SendETicketEmail`)
     * Sends confirmation email with PDF E-Ticket attached and SMS confirmation text.
  3. `ResolveBookingCase` (Automation Step / Change Stage)
     * Resolves case with status **`Resolved-Completed`**.

---

## 5. Data Objects & Data Model Architecture

```mermaid
erDiagram
    CUSTOMER ||--o{ TICKET_BOOKING_RECORD : places
    THEATRE_LOCATION ||--|{ MOVIE_SHOW : hosts
    MOVIE_SHOW ||--|{ SEAT_AVAILABILITY : contains
    MOVIE_SHOW ||--o{ TICKET_BOOKING_RECORD : booked_for
    TICKET_BOOKING_RECORD ||--|| PAYMENT_RECORD : settled_by
```

### 5.1 Data Object Definitions

#### 1. `CineWave-Data-Customer` (Customer Details)
| Property Name | Data Type | Description | Key / Constraint |
| :--- | :--- | :--- | :--- |
| `CustomerID` | Text | Unique identifier for customer | Primary Key |
| `FullName` | Text | Customer full name | Required |
| `EmailAddress` | Text | Email address for notifications | Validated Email Format |
| `PhoneNumber` | Text | Mobile contact number | Validated Phone Regex |
| `LoyaltyTier` | Text | Customer tier (Standard, Silver, Gold, VIP) | Default: Standard |

#### 2. `CineWave-Data-Theatre` (Theatre & Location)
| Property Name | Data Type | Description | Key / Constraint |
| :--- | :--- | :--- | :--- |
| `TheatreID` | Text | Unique theatre location ID | Primary Key |
| `TheatreName` | Text | Commercial name of cinema | Required |
| `City` | Text | City/Location | Required |
| `TotalScreens` | Integer | Number of active auditoriums | > 0 |

#### 3. `CineWave-Data-MovieShow` (Movie & Show Schedule)
| Property Name | Data Type | Description | Key / Constraint |
| :--- | :--- | :--- | :--- |
| `ShowID` | Text | Unique show schedule ID | Primary Key |
| `MovieID` | Text | Movie catalog reference ID | Required |
| `MovieTitle` | Text | Full title of movie | Required |
| `Genre` | Text | Action, Sci-Fi, Drama, etc. | Read-Only |
| `DurationMinutes`| Integer | Movie runtime | Required |
| `ShowDate` | Date | Scheduled date of screening | Must be >= CurrentDate |
| `ShowTime` | TimeOfDay | Scheduled start time | Required |
| `ScreenNumber` | Integer | Auditorium/Screen number | 1 to TotalScreens |
| `BaseTicketPrice` | Currency | Standard ticket price | > 0.00 |

#### 4. `CineWave-Data-SeatAvailability` (Seating Availability)
| Property Name | Data Type | Description | Key / Constraint |
| :--- | :--- | :--- | :--- |
| `SeatRefID` | Text | Composite key (`ShowID` + `SeatNo`) | Primary Key |
| `ScreenID` | Text | Target screen identifier | Required |
| `ShowID` | Text | Target show schedule reference | Foreign Key |
| `RowNumber` | Text | Seat row (e.g., A, B, C) | Required |
| `SeatNumber` | Text | Seat column (e.g., 1, 2, 3) | Required |
| `SeatType` | Local List | `Standard`, `Recliner`, `VIP` | Default: Standard |
| `AvailabilityStatus`| Local List | `Available`, `Reserved`, `Booked` | Default: Available |

#### 5. `CineWave-Data-BookingRecord` (Ticket Booking Record)
| Property Name | Data Type | Description | Key / Constraint |
| :--- | :--- | :--- | :--- |
| `BookingID` | Text | Unique booking confirmation reference | Case ID (e.g., BK-10024) |
| `CustomerRef` | Text | Foreign key to Customer Data | Required |
| `ShowRef` | Text | Foreign key to MovieShow Data | Required |
| `AssignedSeatsList`| Page List | Embedded list of assigned `SeatAvailability` items | Min Length = 1 |
| `SeatCount` | Integer | Total seats requested | 1 to 10 |
| `TotalAmount` | Currency | Calculated final price | > 0.00 |
| `BookingStatus` | Local List | `New`, `Pending-AvailabilityCheck`, `Pending-CustomerConfirm`, `Pending-Payment`, `Resolved-Completed`, `Resolved-Cancelled` | Validated Status |
| `ConfirmationDate`| DateTime | Timestamp of resolution | Auto-generated |

### 5.2 Key Data Page Configurations (Data Architecture)

| Data Page Name | Structure | Scope | Data Source | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `D_TheatreList` | List | Node | Report Definition / DB Lookup | Fetches list of active theatre locations for dropdowns. |
| `D_MovieShowList` | List | Thread | Lookup by `TheatreID` & `Date` | Fetches active movie schedules for selected theatre. |
| `D_SeatMap` | List | Thread | Database List (`ShowID`) | Displays real-time seat availability matrix to Theatre Staff. |
| `D_CustomerDetails`| Page | Request | REST API / CRM Lookup | Fetches customer details based on Email/Phone lookup. |
| `D_SaveBookingRecord`| Savable | Thread | Database Write (Obj-Save) | Persists booking record and seat locks to database. |

---

## 6. Business Logic, Rules & Automation Engine

### 6.1 Case Status Transition Lifecycle
```
[Start] --> New 
        --> Pending-AvailabilityCheck 
        --> Pending-CustomerConfirm 
        --> Pending-Payment 
        --> Resolved-Completed
```
* **Alternate Flows:**
  * If Seats Unavailable: `Pending-AvailabilityCheck` --> `Resolved-Rejected`
  * If Customer Declines or SLA Expiration: `Pending-CustomerConfirm` --> `Resolved-Cancelled`
  * If Payment Fails: `Pending-Payment` --> `Resolved-Failed`

### 6.2 Validations (`Rule-Obj-Validate`)
1. **`ValidateSeatCount`:**
   * **Rule:** `AssignedSeatsList.pxResultCount == .SeatCount`
   * **Message:** "Number of assigned seats must equal requested seat count."
2. **`ValidateShowTiming`:**
   * **Rule:** `.ShowDate >= @CurrentDateTime()`
   * **Message:** "Cannot book tickets for past showtimes."
3. **`ValidateCustomerContact`:**
   * **Rule:** Standard Email & 10-digit Phone regex validation rules.

### 6.3 Decision Logic: Dynamic Ticket Pricing (`Rule-Declare-DecisionTable`)

**Decision Table:** `CalculateTicketPricing`  
**Inputs:** `.SeatType`, `.ShowDate` (IsWeekend?), `.LoyaltyTier`  
**Output:** `.TotalAmount`

| SeatType | IsWeekend | LoyaltyTier | Price Multiplier / Action |
| :--- | :--- | :--- | :--- |
| `VIP` | True | Any | `BasePrice * 1.5 + $5.00` |
| `Recliner` | True | Any | `BasePrice * 1.3 + $3.00` |
| `Standard` | True | Gold/VIP | `BasePrice * 1.1 - 10% Discount` |
| `Standard` | True | Standard | `BasePrice * 1.1` |
| `Standard` | False | Gold/VIP | `BasePrice - 15% Discount` |
| `Standard` | False | Standard | `BasePrice` |

### 6.4 Service Level Agreements (SLAs)

#### 1. `AvailabilityCheck_SLA` (Theatre Staff Assignment)
* **Goal Time:** 15 Minutes
  * *Goal Action:* Send notification reminder to Theatre Staff work queue manager.
* **Deadline Time:** 1 Hour
  * *Deadline Action:* Increase Assignment Urgency (+30), re-route case to `BookingManagerWorklist`.

#### 2. `CustomerConfirm_SLA` (Customer Acceptance)
* **Goal Time:** 30 Minutes
  * *Goal Action:* Send SMS reminder to customer with direct confirmation link.
* **Deadline Time:** 2 Hours
  * *Deadline Action:* Execute automated utility `ReleaseTemporarySeats`, change stage to Alternate Stage, and set status to `Resolved-Cancelled`.

### 6.5 Integrations & Automations

#### 1. Payment Gateway Service (`CineWave-Int-PaymentGateway`)
* **Service Type:** `Connect-REST` (JSON POST)
* **Endpoint:** `https://api.cinewave-payments.com/v1/charge`
* **Request Payload:** `BookingID`, `TotalAmount`, `Currency`, `PaymentToken`.
* **Response Handling:**
  * Status `200 OK` & `PaymentStatus == "SUCCESS"` -> Proceed to Stage 4 Step 2 (`UpdateSeatingInventory`).
  * Status `FAILED` -> Trigger retry logic or route to `Pending-PaymentRetry`.

#### 2. E-Ticket PDF & QR Code Generator (`CineWave-Int-TicketEngine`)
* **Utility Activity:** `GenerateETicketPDF`
* **Mechanism:**
  * Uses Pega's `HTMLtoPDF` activity.
  * Encodes `BookingID` + `CustomerRef` + `ShowRef` into a Base64 QR Code image string.
  * Attaches generated PDF to the case object (`Link-Attachment`).

---

## 7. User Interface (UI/UX Design Architecture)

The system utilizes **Pega Constellation UI** (or Theme-Cosmos) to ensure responsive, high-performance, accessible web views.

```
+-------------------------------------------------------------------------------+
|  CineWave Theatre Operations Portal                                           |
+-------------------------------------------------------------------------------+
|  Case: BK-10024 | Movie: Inception | Show: 2026-08-28 19:30 | Screen #3      |
+-------------------------------------------------------------------------------+
|  SCREEN THIS WAY                                                              |
|  [=========================================================================]  |
|                                                                               |
|  Row A:  [A1-Avail] [A2-Avail]  [A3-LOCKED] [A4-LOCKED]  [A5-Avail] [A6-Avail]  |
|  Row B:  [B1-Avail] [B2-Avail]  [B3-Avail]  [B4-Avail]   [B5-Avail] [B6-Avail]  |
|  Row C:  [C1-VIP]   [C2-VIP]    [C3-VIP]    [C4-VIP]     [C5-VIP]   [C6-VIP]    |
|                                                                               |
|  Selected Seats: A3, A4  | Total Seats: 2  | Total Price: $32.00              |
|                                                                               |
|  [ Confirm & Lock Seats ]                  [ Reject / Show Sold Out ]        |
+-------------------------------------------------------------------------------+
```

### 7.1 Key UI Views & Components
1. **`CollectCustomerInfo` View:**
   * Dynamic Layout with instant field validation for Email & Phone.
2. **`SelectMovieShowDetails` View:**
   * Cascading Dropdowns: Selecting a Location filters Movies -> Selecting a Movie filters Available Showtimes.
3. **`AssignSeatingChart` View (Theatre Staff):**
   * Custom UI Component / Grid displaying real-time seating matrix with color-coded status indicators:
     * 🟩 **Green:** Available
     * 🟨 **Yellow:** Temporary Hold / In Progress
     * 🟥 **Red:** Booked
     * 🟦 **Blue:** Currently Selected by Staff
4. **`CustomerConfirmation` Portal View:**
   * Mobile-first summary card displaying movie poster, location map link, assigned seat numbers, total pricing, and one-click "Confirm Booking" / "Cancel Booking" buttons.

---

## 8. Reporting, Analytics & Key Business Metrics

Pega **Report Definitions** provide real-time operational metrics for managers:

```mermaid
pie title Booking Status Distribution
    "Resolved-Completed" : 70
    "Pending-Payment" : 15
    "Pending-AvailabilityCheck" : 8
    "Resolved-Cancelled" : 5
    "Resolved-Rejected" : 2
```

### 8.1 Key Report Definitions

| Report Name | Business Objective | Category / Chart Type |
| :--- | :--- | :--- |
| `DailyBookingVolumeByLocation` | Tracks total completed bookings grouped by theatre location and date. | Bar Chart / Location Summary |
| `TheatreOccupancyRate` | Calculates percentage of booked seats vs total screen capacity per show. | Donut Chart / Inventory Analytics |
| `RevenueByMovie` | Aggregates total ticket sales revenue per movie title across all screens. | Table / Revenue Report |
| `SLABreachReport` | Identifies assignments that missed Goal/Deadline times in Availability Check stage. | Audit & Operational Compliance |

---

## 9. Summary & Implementation Roadmap

- **Enterprise Class Structure (ECS):** Defined Org, Div, FW, and Implementation layers.
- **Personas & RBAC:** Customer, Staff, Manager, System Automation with access roles & privileges.
- **Case Lifecycle:** 5 Primary Stages + Alternate Stages with explicit steps & statuses.
- **Data Model & Data Pages:** Comprehensive schemas for Customer, Theatre, Movie, Seat, and Booking entities.
- **Business Logic & Rules:** Status management, validation rules, decision tables, SLAs, and integrations.
- **UI/UX Architecture:** Constellation views and interactive seat allocation matrix layout.
- **Reporting:** Operational reports for occupancy, volume, revenue, and SLA compliance.
