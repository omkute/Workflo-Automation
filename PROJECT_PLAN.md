# AI Workflow Automation Builder - Project Plan

## Project Overview
A drag-and-drop workflow automation platform where users create multi-step automated workflows powered by AI. Think "mini Zapier with LLM brain" — designed for small/mid-size businesses to automate repetitive manual operations.

---

## Problem Solved

Every business has workflows like:
- Lead form → copy to spreadsheet → email them → log in CRM
- Support ticket → read → categorize → assign → draft reply
- New employee → manually update 6 different tools

These predictable sequences eat hours weekly. This platform makes AI-powered automation accessible without enterprise pricing.

---

## Features (Scoped for Portfolio)

### Node Types (4-5 core nodes)

| Node | Description |
|------|-------------|
| **Trigger** | Webhook, Form submission, Schedule (cron), Manual |
| **LLM Call** | Summarize, classify, extract, custom prompt (OpenAI/Anthropic) |
| **Send Email** | SMTP/SendGrid - configure recipient, subject, body |
| **DB Write** | Save result to PostgreSQL |
| **HTTP Request** | POST to external webhook (Slack, Notion, etc.) |

### Logic
- Conditional branch (if/else based on AI output)

---

## Tech Stack

| Layer | Technology |
|-------|------------|
| Frontend | React + Vite, React Flow, Zustand |
| Backend | Node.js + Express |
| Database | PostgreSQL + Prisma ORM |
| AI | OpenAI GPT-4 (default) |
| Auth | JWT + bcrypt |

---

## Database Schema

```prisma
User {
  id, email, password_hash, created_at
}

Workflow {
  id, user_id, name, nodes (JSON), edges (JSON), enabled, created_at
}

WorkflowExecution {
  id, workflow_id, status, input_data, output_data, logs (JSON), started_at, completed_at
}

ApiKey {
  id, user_id, provider, encrypted_key
}
```

---

## API Endpoints

```
POST   /api/auth/register
POST   /api/auth/login

GET    /api/workflows
POST   /api/workflows
GET    /api/workflows/:id
PUT    /api/workflows/:id
DELETE /api/workflows/:id
POST   /api/workflows/:id/execute

POST   /api/webhooks/:workflowId    (trigger workflow)

GET    /api/executions/:workflowId
GET    /api/executions/:id
```

---

## Project Structure

```
/client                    React frontend
  /src
    /components
      /nodes              Custom React Flow nodes
      /canvas             Workflow canvas
      /sidebar            Node palette
      /config-panel       Node config form
    /stores               Zustand state
    /api                  API client

/server                    Node.js backend
  /src
    /controllers
    /services
      workflow-engine.js  Executes workflows
      ai-provider.js      OpenAI wrapper
    /routes
    /db
      schema.prisma
```

---

## UI Layout

```
┌─────────────────────────────────────────────────────┐
│  [Logo]  My Workflows    [Save] [Run]    [Logout]  │
├────────┬─────────────────────────────────┬─────────┤
│        │                                 │         │
│ TRIGGER│      CANVAS                     │  CONFIG │
│ ────── │   (React Flow)                  │  PANEL  │
│ Webhook│                                 │         │
│ Form   │      ○──────○──────○            │  Node   │
│ Schedule│     Trigger→LLM→Email           │  Props  │
│        │                                 │         │
│ ────── │                                 │         │
│ ACTIONS│                                 │         │
│ LLM    │                                 │         │
│ Email  │                                 │         │
│ DB     │                                 │         │
│ HTTP   │                                 │         │
│        │                                 │         │
└────────┴─────────────────────────────────┴─────────┘
```

---

## Execution Flow

```
1. User triggers workflow (webhook/cron/manual)
2. Load workflow nodes from DB
3. Execute each node in sequence:
   - Pass output to next node via edge
   - Log each step's input/output
4. Handle errors gracefully, continue or stop
5. Store execution log for debugging
```

---

## Phase 1: MVP (1-2 weeks) - Working Demo

**Goal: One end-to-end working workflow**

1. Auth (register/login) - 1 day
2. Canvas with 4 nodes (Trigger, LLM, Email, DB) - 2 days
3. Save/load workflows to PostgreSQL - 1 day
4. Execute workflow engine - 2 days
5. Execution history UI - 1 day

**Demo Workflow**: Form webhook → LLM summarize → Email to user

---

## Phase 2: Features (1-2 weeks)

1. Add HTTP Request node
2. Add Conditional (if/else) node
3. Better error handling & retry logic
4. API key management UI
5. Multiple AI providers (Anthropic)

---

## Phase 3: Polish (1 week)

1. Drag-and-drop from sidebar to canvas
2. Better node validation
3. Execution step-by-step debugging
4. Deployment scripts

---

## Why This Impresses Employers

- **Real product thinking**: You're solving actual business problems
- **Full-stack depth**: React Flow + Node engine + PostgreSQL
- **AI integration**: Trending, in-demand skill
- **Working demo**: End-to-end execution beats feature-rich broken apps

---

## Ready to Start

Start with:
1. Backend setup (Express + Prisma)
2. Frontend setup (React + Vite + React Flow)
3. Both in parallel

Which should I begin with?