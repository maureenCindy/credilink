# Description
When a new user signs up without an invitation, they land in a **default Portfolio pre-populated with realistic sample data**—giving them an immediate, risk-free environment to explore features. If a user signs up via an invitation link, they skip the default Portfolio entirely and land directly in the Portfolio they were invited to, with their assigned role pre-configured. From there, any user can create additional Portfolios using an **optional setup wizard** where they can configure branding, upload loan agreement templates, and define custom roles alongside defaults like Admin, Finance, Loan Officer, and Auditor. Invited members join specific Portfolios with role-based permissions, and all users access their Portfolios through a unified switcher, allowing them to toggle between Portfolios they own and those they’ve been invited to. This architecture ensures that every user—whether exploring alone or joining an existing team—sees exactly the right context the moment they log in.

# Diagram
┌─────────────────────────────────────────────────────────────────────────────┐
│                           COMPLETE USER JOURNEY                             │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  USER ARRIVES                                                              │
│       │                                                                     │
│       ▼                                                                     │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │  SIGN UP / LOGIN                                                    │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│       │                                                                     │
│       ▼                                                                     │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │  CHECK: Does user have any existing memberships?                    │   │
│  │  (invitations already accepted OR portfolios they own)              │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│       │                              │                                     │
│       ▼ YES (has memberships)        ▼ NO (brand new user)                 │
│  ┌──────────────────────┐      ┌──────────────────────────────────────┐   │
│  │  Show portfolio      │      │  Create DEFAULT PORTFOLIO            │   │
│  │  switcher with       │      │  with SAMPLE DATA                    │   │
│  │  all accessible      │      │                                      │   │
│  │  portfolios          │      │  User sees: "Welcome! Here's an     │   │
│  │                      │      │  example portfolio. Play around,     │   │
│  │  First-time invited  │      │  then create your own or delete     │   │
│  │  users: land in the  │      │  this sample."                       │   │
│  │  portfolio they      │      └──────────────────────────────────────┘   │
│  │  were invited to     │                        │                        │
│  └──────────────────────┘                        │                        │
│         │                                         │                        │
│         └─────────────────┬───────────────────────┘                        │
│                           ▼                                                │
│         ┌─────────────────────────────────────────────────────┐           │
│         │  USER CAN:                                          │           │
│         │  • View current portfolios                          │           │
│         │  • Switch between portfolios                        │           │
│         │  • Create NEW PORTFOLIO (setup wizard)              │           │
│         │  • Delete sample portfolio (if present)             │           │
│         │  • Accept additional invitations                    │           │
│         └─────────────────────────────────────────────────────┘           │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
